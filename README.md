# Tree Medium Patti

The first website for Tree Medium Patti and her Tree Medium reading and coaching service.

## Preview locally

From this directory, run:

```bash
python3 -m http.server 4173
```

Then visit `http://localhost:4173`.

The site is one landing page (`index.html`, with booking) plus Booking Terms and Privacy.
All pages share `simple.css` and `simple.js`. The booking window lives on the home page;
the legal pages link to `/#book`, which opens it. Old oracle, memory-game, and Meet KELA URLs
redirect to the home page (see `vercel.json`).

## Publish on Vercel

This is a dependency-free static website. Connect its GitHub repository to Vercel and deploy with
no build command. The output directory is the project root (`.`).

## Search and social metadata

The production canonical base is currently `https://treemedium.vercel.app`. Canonical links,
Open Graph URLs, JSON-LD, `robots.txt`, and `sitemap.xml` all use that base. When a custom domain is
connected, replace that hostname everywhere before asking search engines to index the new domain.

`assets/social/kela-tree-readings-social.jpg` is the 1200 × 630 social preview image.

## Before public launch

- Confirm a booking email arrives at treemedium@proton.me before the Stripe payment page opens.
- Add the final domain.
- Add the final public Booking Terms and Privacy Notice URLs to Stripe, and require Stripe's terms
  consent checkbox.
- Test the complete booking flow on mobile and desktop.

The booking button opens an affirmative consent gate containing the
confirmed 24-hour cancellation/no-refund policy, private-recording conditions, and privacy summary
before the customer can continue to Stripe. Permanent versions are available in `terms.html` and
`privacy.html`.

## Current confirmed offer

`Tree Medium reading and coaching` is $44. Patti emails a private recorded YouTube link, about
15–20 minutes, within 1–3 business days. The video includes an intuitive reading and an energy
clearing. The booking window collects the client's first name,
last initial, and email, then opens the Stripe Payment Link with the name as `client_reference_id`
(e.g. `John-S`) and the email pre-filled. There is no third-party email step: Patti gets the
details from Stripe's payment notification. There is no phone call.

The generated woodland hero image is an original draft asset created for this project. Replace it
with Patti's photography if a future reference better represents the practice.

The Patti portrait and tree-visit photograph are optimized website copies made from the supplied
image references. Their embedded metadata was removed; the original files remain untouched.

Public contact email: `treemedium@proton.me`.
