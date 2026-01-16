// /**
//  * Inngest webhook endpoint
//  * This is the only Inngest file in the api/ folder - it's an internal webhook
//  * endpoint called by Inngest's infrastructure (not the frontend)
//  * 
//  * Vercel serverless function that serves Inngest functions
//  */



import { inngest } from '../../src/integrations/inngest/client';
import { functions } from '../../src/integrations/inngest/functions';
// import { serve } from 'inngest/hono';

// import { Inngest, InngestCommHandler, type ServeHandlerOptions } from "inngest";

// // const serve = (options: ServeHandlerOptions) => {
// //     const handler = new InngestCommHandler({
// //       frameworkName: "edge",
// //       fetch: fetch.bind(globalThis),
// //       ...options,
// //       handler: (req: Request) => {
// //         return {
// //           body: () => req.json(),
// //           headers: (key) => req.headers.get(key),
// //           method: () => req.method,
// //           url: () => new URL(req.url, `https://${req.headers.get("host") || ""}`),
// //           transformResponse: ({ body, status, headers }) => {
// //             return new Response(body, { status, headers });
// //           },
// //         };
// //       },
// //     });
  
// //     return handler.createHandler();
// //   };
  

// // Create the Inngest serve handler with all functions
// // For Vercel, serve returns a handler that can be used as default export
// const handler = serve({
//   client: inngest,
//   functions,
// });

// // Vercel serverless functions should export a default handler
// export default handler;

// // 


import { Hono } from "hono";
import { serve } from "inngest/hono";

const app = new Hono();

app.on(
  ["GET", "PUT", "POST"],
  "/*",
  serve({
    client: inngest,
    functions,
    streaming: "allow",
  })
);

export default app;