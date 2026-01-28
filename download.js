const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());

async function getFilteredSubs(query) {
    const browser = await puppeteer.launch({ headless: true });
    const page = await browser.newPage();
    
    // Using the extension headers you intercepted
    const headers = {
        "Api-Key": "MAdYGfj6mHJGPrbey7umsNL94yGweUAK",
        "X-User-Agent": "substital v2.7"
    };

    try {
        console.log(`--- Fetching and filtering for "jujutsu" ---`);
        await page.setExtraHTTPHeaders(headers);

        const searchUrl = `https://api.opensubtitles.com/api/v1/subtitles?languages=en&query=${encodeURIComponent(query)}`;
        await page.goto(searchUrl, { waitUntil: 'networkidle2' });

        const content = await page.evaluate(() => document.body.innerText);
        const json = JSON.parse(content);

        if (!json.data) return console.log("No data found.");

        // Filter: Only keep results where the release name includes "jujutsu" (case insensitive)
        const filtered = json.data.filter(item => 
            item.attributes.release.toLowerCase().includes('jujutsu')
        );

        console.log(`Found ${filtered.length} matching results.\n`);

        for (const item of filtered) {
            const releaseName = item.attributes.release;
            const fileId = item.attributes.files[0].file_id;

            // Trigger the POST request for the download link inside the browser context
            const dlLink = await page.evaluate(async (fId, h) => {
                const response = await fetch("https://api.opensubtitles.com/api/v1/download", {
                    method: "POST",
                    headers: { ...h, "Content-Type": "application/json" },
                    body: JSON.stringify({ file_id: fId })
                });
                const res = await response.json();
                return res.link;
            }, fileId, headers);

            console.log(`Release: ${releaseName}`);
            console.log(`File ID: ${fileId}`);
            console.log(`Link:    ${dlLink}`);
            console.log(`--------------------------------------------------`);
        }

    } catch (err) {
        console.error("Process failed:", err.message);
    } finally {
        await browser.close();
    }
}

// Call with your query
getFilteredSubs("jujutsu kaisen 0");