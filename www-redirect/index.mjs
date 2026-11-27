// www.cull.photography has no pages of its own: every address is sent on to
// the same page on cull.photography, over https, keeping the query.
const SITE = "https://cull.photography";
const PERMANENT_REDIRECT = 301;

export default {
  fetch(request) {
    const from = new URL(request.url);
    return Response.redirect(new URL(`${from.pathname}${from.search}`, SITE).toString(), PERMANENT_REDIRECT);
  },
};
