// Stands in for api.resend.com during the end-to-end test: keeps each email so the test can open its link.
import { createServer } from "node:http";

const port = Number(process.env.MAIL_CATCHER_PORT ?? 3199);
const emails = [];

createServer((request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${port}`);
  if (request.method === "POST" && url.pathname === "/emails") {
    let body = "";
    request.on("data", (chunk) => (body += chunk));
    request.on("end", () => {
      emails.push(JSON.parse(body));
      response.writeHead(200, { "content-type": "application/json" }).end('{"id":"caught"}');
    });
    return;
  }
  if (request.method === "GET" && url.pathname === "/emails") {
    const to = url.searchParams.get("to");
    const found = emails.filter((email) => email.to.includes(to));
    response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(found));
    return;
  }
  response.writeHead(url.pathname === "/health" ? 200 : 404).end();
}).listen(port);
