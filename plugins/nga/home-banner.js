$done({
  response: {
    status: 404,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "Cache-Control": "no-store"
    },
    body: "{\"code\":-1,\"msg\":\"module disabled\"}"
  }
});
