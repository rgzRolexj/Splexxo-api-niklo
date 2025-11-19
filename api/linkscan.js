// ================== CONFIG ==================
const YOUR_API_KEYS = ["SPLEXXO"]; // optional: agar key system lagana ho
// ============================================

module.exports = async (req, res) => {
  // CORS + JSON
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (req.method !== "GET") {
    return res.status(405).json({ status: false, error: "method not allowed" });
  }

  const { host, type = "both", key } = req.query || {};

  // 🛡️ Optional: Agar tum key lagana chahte ho
  if (YOUR_API_KEYS.length && !YOUR_API_KEYS.includes(key)) {
    // Agar key check nahi chahiye to ye block hata sakte ho
    // ya YOUR_API_KEYS ko [] kar do
    // return res.status(403).json({ status: false, error: "invalid key" });
  }

  if (!host) {
    return res
      .status(400)
      .json({ status: false, error: "Missing host parameter" });
  }

  // URL build
  let url = host;
  if (!/^https?:\/\//i.test(url)) {
    url = "https://" + host;
  }

  try {
    const upstream = await fetch(url, {
      redirect: "follow",
    });

    const html = await upstream.text().catch(() => "");

    if (!upstream.ok || !html) {
      return res.status(502).json({
        status: false,
        error: "Unable to load website",
        details: `HTTP ${upstream.status}`,
      });
    }

    // =============== LINK PARSE ===============

    const allLinksSet = new Set();
    const apiLinksSet = new Set();

    // Relative → absolute
    function absUrl(baseHost, link) {
      if (/^https?:\/\//i.test(link)) return link;

      // Ignore mailto, tel, javascript, etc.
      if (/^(mailto:|tel:|javascript:)/i.test(link)) return null;

      return "https://" + baseHost.replace(/^https?:\/\//i, "") + "/" + link.replace(/^\/+/, "");
    }

    // Simple <a href=""> extraction via regex
    const re = /<a[^>]+href=["']([^"']+)["']/gi;
    let match;
    while ((match = re.exec(html)) !== null) {
      const href = match[1].trim();
      if (!href || /^javascript:/i.test(href)) continue;

      const absolute = absUrl(url, href);
      if (!absolute) continue;

      allLinksSet.add(absolute);

      // Basic API detection
      if (
        /\/api\//i.test(absolute) ||
        /\.php(\?|$)/i.test(absolute) ||
        /\.json(\?|$)/i.test(absolute) ||
        /\.xml(\?|$)/i.test(absolute) ||
        /\.aspx(\?|$)/i.test(absolute)
      ) {
        apiLinksSet.add(absolute);
      }
    }

    const all_links = Array.from(allLinksSet);
    const api_links = Array.from(apiLinksSet);

    let data;
    if (type === "link") {
      data = all_links;
    } else if (type === "api") {
      data = api_links;
    } else {
      data = {
        all_links,
        api_links,
      };
    }

    return res.status(200).json({
      status: true,
      host,
      mode: type,
      count: Array.isArray(data) ? data.length : undefined,
      data,
      developer: "splexxo",
      credit_by: "splexx", // yahan tumhara credit
      telegram: "splexx",  // agar chaaho to apna @username daal sakte ho
    });
  } catch (err) {
    return res.status(502).json({
      status: false,
      error: "request failed",
      details: err.message || "unknown error",
    });
  }
};
