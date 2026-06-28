const http = require("http");

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
  });

  res.end("<h1>Node.js 서버 실행 성공!</h1>");
});

server.listen(3000, () => {
  console.log("서버 실행 중: http://localhost:3000");
});