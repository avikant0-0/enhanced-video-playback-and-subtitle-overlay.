const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
  const fileId = '7777048'; // Replace with your actual File ID
  const downloadPath = path.resolve(__dirname, 'subtitles');
  
  const browser = await puppeteer.launch({ headless: true });
  const page = await browser.newPage();

  // Set the download directory
  const client = await page.target().createCDPSession();
  await client.send('Page.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: downloadPath,
  });

  try {
    console.log(`Starting download for File ID: ${fileId}...`);
    
    // OpenSubtitles download URL pattern
    // Note: Some IDs may require the /subdl/ or /en/download/file/ pathing
    await page.goto(`https://www.opensubtitles.org/en/download/file/${fileId}`, {
      waitUntil: 'networkidle2',
    });

    // Short wait to ensure the download initiates
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    console.log(`Download triggered. Check the folder: ${downloadPath}`);
  } catch (error) {
    console.error('Error downloading the file:', error);
  } finally {
    await browser.close();
  }
})();