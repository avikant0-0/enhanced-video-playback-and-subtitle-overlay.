const fs = require('fs');
const { Readable } = require('stream');
const { finished } = require('stream/promises');

async function downloadVTT() {
  const targetUrl = "https://v.vrv.co/static/9b0c3b8797473e7e4af7439586366ff3/1/clean/closed-caption-5590-en-US-1715615862.vtt?Policy=eyJTdGF0ZW1lbnQiOlt7IlJlc291cmNlIjoiaHR0cHM6Ly92LnZydi5jby9zdGF0aWMvOWIwYzNiODc5NzQ3M2U3ZTRhZjc0Mzk1ODYzNjZmZjMvMS9jbGVhbi9jbG9zZWQtY2FwdGlvbi01NTkwLWVuLVVTLTE3MTU2MTU4NjIudnR0IiwiQ29uZGl0aW9uIjp7IkRhdGVMZXNzVGhhbiI6eyJBV1M6RXBvY2hUaW1lIjoxNzY5NTE0OTg1fX19XX0_&Key-Pair-Id=APKAJMWSQ5S7ZB3MF5VA&Signature=fZ5TEnCnqF4J5Y~9flTkXPFQ1tmHVPo5KBG~maaO6i3YprNGphELJkrnVMUOrB0MjwXS2kTH0MvrJvxmeWBxWgaGbfFmeAnBQZBWn1S~PvR4Kydv0-viL075BGtV69oNc1w9yka2L898tiU-nf4ytZTqJyTvUZUNsbm~w0kWHYvjFLoNqWB4OwoodaN1PXx5Y-KaM1eVeNHc6cMx~Nx89wnijzszWwt-r~mu-PR2bbMghFwxChedb2ZVNZOhHyJkVy80KieBSVXMpGUN0mui4fE6KOsA4kF1K8WVtpCXchXIoolnKK89GLHZ966sR-WfK~DT4Rtm7dnaEw9qMnnHGg__";

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": "https://static.crunchyroll.com/",
        "Accept": "*/*",
        "Accept-Language": "en-US,en-IN;q=0.9,en;q=0.8,hi;q=0.7",
        "Sec-Fetch-Mode": "cors",
        "Sec-Fetch-Site": "cross-site"
      }
    });

    if (!response.ok) {
      throw new Error(`Server status: ${response.status}`);
    }

    const fileStream = fs.createWriteStream('closed-caption.vtt');
    
    if (response.body) {
       await finished(Readable.fromWeb(response.body).pipe(fileStream));
       console.log("Download complete: closed-caption.vtt");
    }

  } catch (error) {
    console.error("Download failed:", error.message);
  }
}

downloadVTT();