// The browser sees one address for the pages and the API, as in production.
module.exports = {
  '/api': { target: `http://localhost:${process.env.API_PORT ?? 3000}` },
};
