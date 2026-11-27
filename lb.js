const http = require("http");
const servers = [3001 , 3002 , 3003];

// forward: sends the client's request to one backend server on `port`, and streams the answer back.
// clientReq/clientRes = the user's side; proxyReq/proxyRes = our side talking to the backend.
// tries counts the servers already attempted, so a dead server fails over to the next one but never loops forever.
function forward(clientReq , clientRes , port , tries = 0){
    const proxyReq = http.request(
        {
            host: "localhost",
            port: port,
            path: clientReq.url,
            method: clientReq.method,
            headers: clientReq.headers,
        },
        (proxyRes) =>{
            clientRes.writeHead(proxyRes.statusCode , proxyRes.headers);
            proxyRes.pipe(clientRes);
        }
    );

    // If the backend is down (e.g. ECONNREFUSED): retry on the next server in the round-robin order. After all servers have been tried, reply 502 Bad Gateway.
    proxyReq.on("error" , () =>{
        if (tries < servers.length - 1){
            // next: shared round-robin pointer - the index of the server that should get the next request.
            let nextPort = servers[next];
            next = (next + 1) % servers.length;
            console.log("port", port, "is down, retrying on", nextPort);
            forward(clientReq , clientRes , nextPort , tries + 1);
        }
        else{
            clientRes.writeHead(502 , {"Content-Type": "application/json"});
            clientRes.end(JSON.stringify({error: "Bad Gateway"}));
        }
    });
    clientReq.pipe(proxyReq);
}

let next = 0;
// The load balancer itself: for each incoming request pick the next server in rotation (round robin) and forward the request to it.
const lb = http.createServer((clientReq , clientRes) =>{
    const port = servers[next];
    next = (next + 1) % servers.length;
    console.log("LB sending to ", port);
    forward(clientReq, clientRes, port , 0);
});

lb.listen(3000 , () => console.log("load balancer on 3000"));