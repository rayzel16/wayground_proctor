exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store"
  };

  if (event.httpMethod !== "GET") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const studentId = (event.queryStringParameters?.studentId || "").trim();
  if (!studentId) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: "Student ID is required." }) };
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Cloudinary server configuration is missing." }) };
  }

  const safe = studentId.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 60) || "unknown-student";
  const studentTag = `student_${safe}`;
  const expression = `resource_type:image AND type:upload AND tags=${studentTag}`;

  const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString("base64");
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/search`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        expression,
        max_results: 100,
        sort_by: [{ created_at: "desc" }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({ error: data.error?.message || "Cloudinary search failed." })
      };
    }

    const resources = (data.resources || []).map(item => ({
      public_id: item.public_id,
      secure_url: item.secure_url,
      created_at: item.created_at,
      width: item.width,
      height: item.height
    }));

    return { statusCode: 200, headers, body: JSON.stringify({ resources }) };
  } catch (error) {
    console.error("Cloudinary search error:", error);
    return { statusCode: 500, headers, body: JSON.stringify({ error: "Unable to search captures right now." }) };
  }
};
