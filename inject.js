console.log("inject.js loaded");
let currentSpeed = 1.0;
const speedStep = 0.25;
let selectedVideo = null;
let subtitleOverlay = null;
let resizeObserver = null;
let parsedSubtitles = [];
let subtitleOffset = 0; // In milliseconds
const offsetStep = 100; // 100ms
let intervalId = null;

function srtTimeToMs(timeString) {
    const [h, m, s_ms] = timeString.split(':');
    const [s, ms] = s_ms.split(',');
    return parseInt(h) * 3600000 +
           parseInt(m) * 60000 +
           parseInt(s) * 1000 +
           parseInt(ms);
}

function parseSrt(srtContent) {
    const subtitles = [];
    const blocks = srtContent.trim().replace(/\r/g, '').split('\n\n');

    blocks.forEach(block => {
        const lines = block.split('\n');
        if (lines.length >= 2) {
            const idMatch = lines[0].match(/^\d+$/);
            const timeMatch = lines[1].match(/(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})/);
            
            if (timeMatch) {
                const id = idMatch ? parseInt(idMatch[0]) : null;
                const timeStart = timeMatch[1];
                const timeEnd = timeMatch[2];
                const text = lines.slice(2).join('\n');

                subtitles.push({
                    id: id,
                    startTime: srtTimeToMs(timeStart),
                    endTime: srtTimeToMs(timeEnd),
                    text: text
                });
            } else {
                // Handle cases where a block might not have a valid timestamp line
                // For example, the very first line of the file if it's not a subtitle number
                if (lines.length > 0 && !idMatch) {
                    // This could be a header or comment in the SRT, lets try to recover
                    const potentialTimeMatch = lines[0].match(/(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})/);
                    if(potentialTimeMatch) {
                         const text = lines.slice(1).join('\n');
                         subtitles.push({
                            id: null,
                            startTime: srtTimeToMs(potentialTimeMatch[1]),
                            endTime: srtTimeToMs(potentialTimeMatch[2]),
                            text: text
                        });
                    }
                }
            }
        }
    });
    return subtitles;
}

function vttTimeToMs(timeString) {
    const parts = timeString.split(':');
    let h, m, s_ms, s, ms;

    if (parts.length === 3) {
        [h, m, s_ms] = parts;
    } else {
        h = 0;
        [m, s_ms] = parts;
    }

    [s, ms] = s_ms.split('.'); // VTT uses dot for milliseconds
    
    return parseInt(h) * 3600000 +
           parseInt(m) * 60000 +
           parseInt(s) * 1000 +
           parseInt(ms);
}

function parseVtt(vttContent) {
    const subtitles = [];
    const blocks = vttContent.trim().replace(/\r/g, '').split('\n\n');

    blocks.forEach(block => {
        const lines = block.split('\n');
        // Remove "WEBVTT" header if present
        if (lines.length > 0 && lines[0].startsWith('WEBVTT')) {
            lines.shift(); 
        }
        // Remove empty lines at the beginning of a block
        while (lines.length > 0 && lines[0].trim() === "") {
            lines.shift();
        }

        // Find the line with the timestamp
        let timeLineIndex = lines.findIndex(line => line.includes('-->'));
        if (timeLineIndex === -1) return; // Skip blocks without valid timestamps

        const timeLine = lines[timeLineIndex];
        // Regex to capture optional hours (?:\\d{2}:)? and then MM:SS.mmm
        const timeMatch = timeLine.match(/((?:\d{2}:)?\d{2}:\d{2}\.\d{3}) --> ((?:\d{2}:)?\d{2}:\d{2}\.\d{3})/);

        if (timeMatch) {
            const startTime = timeMatch[1];
            const endTime = timeMatch[2];
            // Extract text, ignoring the ID line and any VTT-specific settings on the time line itself
            // Also strip HTML-like tags from the subtitle text
            const text = lines.slice(timeLineIndex + 1).join('\n').replace(/<[^>]+>/g, ''); 

            subtitles.push({
                startTime: vttTimeToMs(startTime),
                endTime: vttTimeToMs(endTime),
                text: text
            });
        }
    });
    return subtitles;
}


async function loadSubtitles() {
    try {
        const response = await fetch(chrome.runtime.getURL('closed-caption.vtt')); // Fetch VTT
        if (!response.ok) {
            console.error("Failed to fetch subtitles. Status: ", response.status);
            return;
        }
        const data = await response.text();
        parsedSubtitles = parseVtt(data); // Use VTT parser
    } catch (error) {
        console.error("Error loading subtitles:", error);
    }
}

const setSpeedOnSelectedVideo = () => {
  if (selectedVideo) {
    if (selectedVideo.playbackRate !== currentSpeed) {
      selectedVideo.playbackRate = currentSpeed;
    }
  }
};

const increaseSpeed = () => {
  currentSpeed = Math.min(currentSpeed + speedStep, 16.0);
  updateSpeedIndicator();
  setSpeedOnSelectedVideo(); // Apply speed immediately
};

const decreaseSpeed = () => {
  currentSpeed = Math.max(currentSpeed - speedStep, 0.0);
  updateSpeedIndicator();
  setSpeedOnSelectedVideo(); // Apply speed immediately
};

const updateSpeedIndicator = () => {
    const speedIndicator = document.getElementById("video-speed-indicator");
    if (speedIndicator) {
        speedIndicator.textContent = selectedVideo ? `${currentSpeed.toFixed(2)}x` : "Select a video";
    }
}

const increaseSubtitleOffset = () => {
  subtitleOffset += offsetStep;
  updateSubtitleOffsetIndicator();
};

const decreaseSubtitleOffset = () => {
  subtitleOffset -= offsetStep;
  updateSubtitleOffsetIndicator();
};

const updateSubtitleOffsetIndicator = () => {
    const offsetIndicator = document.getElementById("subtitle-offset-indicator");
    if (offsetIndicator) {
        offsetIndicator.textContent = `${(subtitleOffset / 1000).toFixed(1)}s`;
    }
}

// New function to update subtitle overlay content
const updateSubtitleTime = () => {
    if (selectedVideo && subtitleOverlay && parsedSubtitles.length > 0) {
        const currentTimeMs = (selectedVideo.currentTime * 1000) + subtitleOffset;
        const currentSubtitle = parsedSubtitles.find(subtitle => 
            currentTimeMs >= subtitle.startTime && currentTimeMs <= subtitle.endTime
        );

        if (currentSubtitle) {
            subtitleOverlay.textContent = currentSubtitle.text;
        } else {
            subtitleOverlay.textContent = ''; // Clear the overlay if no subtitle is active
        }
    }
};

const createUI = () => {
    let container = document.getElementById("video-speed-container");
    if (!container) {
        container = document.createElement("div");
        container.id = "video-speed-container";
        container.style.zIndex = "9999";
        container.style.display = "flex";
        container.style.alignItems = "center";
        container.style.gap = "10px"; // Increased gap

        // --- Speed Controls ---
        const speedContainer = document.createElement("div");
        speedContainer.style.display = "flex";
        speedContainer.style.alignItems = "center";
        speedContainer.style.gap = "5px";

        const decreaseButton = document.createElement("button");
        decreaseButton.textContent = "-";
        decreaseButton.onclick = (event) => { event.stopPropagation(); decreaseSpeed(); };

        const speedIndicator = document.createElement("span");
        speedIndicator.id = "video-speed-indicator";
        speedIndicator.textContent = "Select a video";
        speedIndicator.style.color = "white";
        speedIndicator.style.backgroundColor = "rgba(0,0,0,0.5)";
        speedIndicator.style.padding = "5px";
        speedIndicator.style.borderRadius = "5px";

        const increaseButton = document.createElement("button");
        increaseButton.textContent = "+";
        increaseButton.onclick = (event) => { event.stopPropagation(); increaseSpeed(); };

        speedContainer.appendChild(decreaseButton);
        speedContainer.appendChild(speedIndicator);
        speedContainer.appendChild(increaseButton);

        // --- Subtitle Offset Controls ---
        const subtitleContainer = document.createElement("div");
        subtitleContainer.style.display = "flex";
        subtitleContainer.style.alignItems = "center";
        subtitleContainer.style.gap = "5px";

        const decreaseOffsetButton = document.createElement("button");
        decreaseOffsetButton.textContent = "-";
        decreaseOffsetButton.onclick = (event) => { event.stopPropagation(); decreaseSubtitleOffset(); };

        const offsetIndicator = document.createElement("span");
        offsetIndicator.id = "subtitle-offset-indicator";
        offsetIndicator.textContent = "0.0s";
        offsetIndicator.style.color = "white";
        offsetIndicator.style.backgroundColor = "rgba(0,0,0,0.5)";
        offsetIndicator.style.padding = "5px";
        offsetIndicator.style.borderRadius = "5px";

        const increaseOffsetButton = document.createElement("button");
        increaseOffsetButton.textContent = "+";
        increaseOffsetButton.onclick = (event) => { event.stopPropagation(); increaseSubtitleOffset(); };

        subtitleContainer.appendChild(decreaseOffsetButton);
        subtitleContainer.appendChild(offsetIndicator);
        subtitleContainer.appendChild(increaseOffsetButton);
        
        container.appendChild(speedContainer);
        container.appendChild(subtitleContainer);
    }
    return container;
};

const createOrUpdateSubtitleOverlay = (video) => {
    if (!subtitleOverlay) {
        subtitleOverlay = document.createElement("div");
        subtitleOverlay.id = "subtitle-overlay";
        // textContent will be updated by updateSubtitleTime
        subtitleOverlay.style.position = "absolute";
        subtitleOverlay.style.color = "white";
        subtitleOverlay.style.backgroundColor = "rgba(0,0,0,0.5)"; // Add a background for readability
        subtitleOverlay.style.fontSize = "20px";
        subtitleOverlay.style.textAlign = "center";
        subtitleOverlay.style.padding = "10px";
        subtitleOverlay.style.zIndex = "1"; // z-index relative to the parent
        subtitleOverlay.style.pointerEvents = "none"; // Make it non-interactive
        subtitleOverlay.style.width = "100%"; // Span the full width of the video

        const parent = video.parentElement;
        if (getComputedStyle(parent).position === 'static') {
            parent.style.position = "relative"; // Important for absolute positioning of child
        }
        parent.appendChild(subtitleOverlay);
    }

    const videoRect = video.getBoundingClientRect();
    const parentRect = video.parentElement.getBoundingClientRect();

    // Position at the bottom
    subtitleOverlay.style.bottom = `${parentRect.height - videoRect.bottom}px`; // Adjusted to stick to the bottom of the video
    subtitleOverlay.style.left = `${videoRect.left - parentRect.left}px`;
    subtitleOverlay.style.width = `${videoRect.width}px`; // Match video width
    subtitleOverlay.style.height = 'auto'; // Let height adjust to content
}

const handleVideoClick = (event) => {
    // Clean up previous selection
    if (selectedVideo) {
        selectedVideo.style.border = "none";
        // Remove old listener
        selectedVideo.removeEventListener("timeupdate", updateSubtitleTime);
    }
    if (resizeObserver) {
        resizeObserver.disconnect();
    }
    if (subtitleOverlay) {
        subtitleOverlay.remove();
        subtitleOverlay = null;
    }

    selectedVideo = event.target;
    
    // Add new listener
    selectedVideo.addEventListener("timeupdate", updateSubtitleTime);

    const container = createUI();
    const parent = selectedVideo.parentElement;
    if (getComputedStyle(parent).position === 'static') {
        parent.style.position = "relative";
    }
    parent.appendChild(container);
    container.style.position = "absolute";
    container.style.top = "10px";
    container.style.right = "10px";
    
    createOrUpdateSubtitleOverlay(selectedVideo);
    
    // Observe the video for size changes
    resizeObserver = new ResizeObserver(() => {
        if(selectedVideo) {
            createOrUpdateSubtitleOverlay(selectedVideo);
        }
    });
    resizeObserver.observe(selectedVideo);

    updateSpeedIndicator();
    setSpeedOnSelectedVideo();

    // Initial update
    updateSubtitleTime();
};


const findAndAttachToVideos = () => {
  const videos = document.getElementsByTagName("video");
  for (const video of videos) {
    if (!video.dataset.videoAttached) {
      video.addEventListener("click", handleVideoClick);
      video.dataset.videoAttached = "true";
    }
  }
};

const initialize = () => {
    loadSubtitles();
    intervalId = setInterval(findAndAttachToVideos, 500);
}

const deinitialize = () => {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
    }

    const container = document.getElementById("video-speed-container");
    if (container) {
        container.remove();
    }

    if (subtitleOverlay) {
        subtitleOverlay.remove();
        subtitleOverlay = null;
    }

    const videos = document.getElementsByTagName("video");
    for (const video of videos) {
        video.removeEventListener("click", handleVideoClick);
        delete video.dataset.videoAttached;
        video.style.border = "none";
    }
}

chrome.storage.sync.get('extensionEnabled', (data) => {
  if (data.extensionEnabled) {
    initialize();
  }
});

chrome.storage.onChanged.addListener((changes, namespace) => {
  if (changes.extensionEnabled) {
    if (changes.extensionEnabled.newValue) {
      initialize();
    } else {
      deinitialize();
    }
  }
});
