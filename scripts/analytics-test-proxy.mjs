// Local test reverse proxy. Forward the blog and its Next.js development socket.
import http from "node:http";
import net from "node:net";

const appPort = 3012;
const blogPort = 3011;
const proxyPort = 3010;

function upstream(url) {
  return /^\/blog(?:[/?]|$)/.test(url) ? blogPort : appPort;
}

const proxy = http.createServer((request, response) => {
  const outgoing = http.request({
    hostname: "localhost",
    port: upstream(request.url),
    path: request.url,
    method: request.method,
    headers: request.headers,
  }, (incoming) => {
    response.writeHead(incoming.statusCode, incoming.headers);
    incoming.pipe(response);
  });
  outgoing.on("error", () => {
    response.writeHead(502).end();
  });
  request.pipe(outgoing);
});

proxy.on("upgrade", (request, socket, head) => {
  const server = net.connect(upstream(request.url), "localhost", () => {
    server.write(`${request.method} ${request.url} HTTP/${request.httpVersion}\r\n`);
    for (let index = 0; index < request.rawHeaders.length; index += 2) {
      server.write(`${request.rawHeaders[index]}: ${request.rawHeaders[index + 1]}\r\n`);
    }
    server.write("\r\n");
    if (head.length) server.write(head);
    socket.pipe(server).pipe(socket);
  });
  server.on("error", () => socket.destroy());
  socket.on("error", () => server.destroy());
  socket.on("close", () => server.destroy());
});

proxy.listen(proxyPort, () => console.log(`Analytics test proxy listening on http://localhost:${proxyPort}`));
