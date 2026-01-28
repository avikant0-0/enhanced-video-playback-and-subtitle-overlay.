const searchSubtitles = async (query, retries = 3) => {
  const url = `https://api.opensubtitles.com/api/v1/subtitles?languages=en&query=${encodeURIComponent(query)}`;

  const options = {
    method: "GET",
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.0.0 Safari/537.36",
      "Api-Key": "MAdYGfj6mHJGPrbey7umsNL94yGweUAK",
      "X-User-Agent": "substital v2.7",
      "Accept": "application/json",
      "Connection": "keep-alive"
    }
  };

  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      
      if (response.status === 429) {
        console.log("Rate limited. Waiting 2 seconds...");
        await new Promise(res => setTimeout(res, 2000));
        continue;
      }

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      return await response.json();
    } catch (error) {
      if (i === retries - 1) throw error;
      console.log(`Attempt ${i + 1} failed (ECONNRESET). Retrying...`);
      // Wait a bit before retrying
      await new Promise(res => setTimeout(res, 1000));
    }
  }
};

searchSubtitles("jujutsu kaisen")
  .then(data => console.log("Success:", data.total_count, "results found"))
  .catch(err => console.error("Final Failure:", err.message));