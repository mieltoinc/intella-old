// src/index.ts
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import initiate from '../routes/sessions/initiate.ts';
import sessionId from '../routes/sessions/index.ts';
import send from '../routes/sessions/send.ts';
import segments from '../routes/sessions/segments.ts';
import stream from '../routes/streams/index.ts';
import subscriptionToken from '../routes/sessions/subscription-token.ts';
import inngest from '../routes/inngest/inngest.ts';


const app = new Hono().basePath('/api');

app.use('*', cors())

// Mount sub-apps
app.route('/sessions/initiate', initiate);
app.route('/sessions/:id', sessionId);
app.route('/sessions/:id/send', send);
app.route('/sessions/:id/segments', segments);
app.route('/streams/:sessionId', stream);
app.route('/sessions/subscription-token', subscriptionToken);
app.route('/inngest', inngest);

export default app;
