let parsed;
try {
  parsed = JSON.parse($response.body || "{}");
} catch (e) {
  $done({});
}

if (
  parsed &&
  Array.isArray(parsed.result) &&
  parsed.result.every(
    (item) =>
      item &&
      typeof item === "object" &&
      "tid" in item &&
      "title" in item &&
      "image" in item
  )
) {
  parsed.result = [];
  $done({
    status: $response.status || 200,
    headers: $response.headers,
    body: JSON.stringify(parsed)
  });
} else {
  $done({});
}
