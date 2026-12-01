const http=require('http'),fs=require('fs'),path=require('path');
const dir=__dirname;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.gz':'application/gzip'};
http.createServer((req,res)=>{
  let p=decodeURIComponent(req.url.split('?')[0]); if(p==='/')p='/index.html';
  const fp=path.join(dir,p);
  fs.readFile(fp,(err,data)=>{ if(err){res.writeHead(404);res.end('not found');return;}
    res.writeHead(200,{'Content-Type':types[path.extname(fp)]||'application/octet-stream'});res.end(data);});
}).listen(8767,'127.0.0.1',()=>console.log('site on 8767'));
