// The browser sees one address for the pages and the API, as in production.
module.exports = {
  // `ws` is for the live connection.
  '/api': { target: `http://localhost:${process.env.API_PORT ?? 3000}`, ws: true },
};
