const serverless = require('serverless-http');
const app = require('../../server');

let cachedHandler;

exports.handler = async (event, context) => {
  context.callbackWaitsForEmptyEventLoop = false;
  await app.connectDB();

  if (!cachedHandler) {
    cachedHandler = serverless(app);
  }

  return cachedHandler(event, context);
};
