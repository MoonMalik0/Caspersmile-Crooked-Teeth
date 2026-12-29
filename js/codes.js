/* The nine products in the game, and the discount code each one gives.

   THIS IS THE ONLY FILE TO CHANGE FOR CODES.

   THE CODES BELOW ARE SAMPLES FOR THE PITCH. They do not exist in the shop yet, so they take nothing off at the checkout.
   While  live  is false the game says so above every code, and its buttons open the plain product pages.
   Once all ten codes have been made in the caspersmile.uk Shopify admin, change  live: false  to  live: true
   NOTES.md lists the settings for each code.

     code   exactly as it is set up in Shopify. With nothing between the quote marks, the game shows the product without a code
     note   one short line shown under the code: what it takes off, and when it ends

   Anybody can open this file on the website and read it. So real codes need an end date, a limit on how many
   times they can be used, and one use per customer.

   The names and the sentences are the shop's own. The order is the order of the levels. The products themselves are 3D models, in goods.js. */
window.CS = window.CS || {};
CS.SHOP = {
  home: 'https://caspersmile.uk',
  page: 'https://caspersmile.uk/collections/our-products/accessories',

  /* false: samples for the pitch. true: the codes exist in the shop */
  live: false,

  /* for finishing the whole game: every aligner, and all four pieces of the big retainer */
  finish: { code: 'CROOKEDTOWN', note: '15% off any of the nine accessories until 31 March 2027, once per customer' },

  products: [
    { code: 'MINTIMPRESS', note: '15% off until 31 March 2027, once per customer',
      name: 'Dental Impression kit', handle: 'impression-kit',
      line: 'Our easy-to-use dental impressions kit is designed to help you take precise molds of your teeth at home with no clinic visits.' },

    { code: 'MINTWHITEN', note: '15% off until 31 March 2027, once per customer',
      name: 'Teeth Whitening Kit', handle: 'teeth-whitening-kit',
      line: 'Get a radiant, stain-free smile with Caspersmile Teeth Whitening Kit.' },

    { code: 'MINTCARE', note: '15% off until 31 March 2027, once per customer',
      name: 'Aligner Care Pack', handle: 'aligner-care-pack',
      line: 'This affordable kit includes everything you need: a pull tool, chewies, a carrying case, and a cleaner + whitener.' },

    { code: 'MINTPEN', note: '15% off until 31 March 2027, once per customer',
      name: 'Caspersmile Teeth Whitening Pen', short: 'Teeth Whitening Pen', handle: 'caspersmile-teeth-whitening-pen',
      line: 'Elevate your smile instantly with the Caspersmile Whitening Pen, a simple and portable way to erase stains wherever you are.' },

    { code: 'MINTUV', note: '15% off until 31 March 2027, once per customer',
      name: 'UV Ultrasonic Cleaner', handle: 'uv-ultrasonic-cleaner',
      line: 'Keep your clear aligners, retainers, mouth guards, and night guards sparkling clean with the Caspersmile UV Ultrasonic Cleaner.' },

    { code: 'MINTTABS', note: '15% off until 31 March 2027, once per customer',
      name: 'Cleansing tablets for aligners, retainers & dentures', short: 'Cleansing tablets', handle: 'cleansing-tablets',
      line: 'Keep your aligners, retainers, dentures, and night guards clean and fresh with Caspersmile Cleansing Tablets.' },

    { code: 'MINTCASE', note: '15% off until 31 March 2027, once per customer',
      name: 'Travel Case', handle: 'travel-case',
      line: 'Keep your retainers, aligners, night guards, or mouth guards safe and clean with the Caspersmile Travel Case.' },

    { code: 'MINTCLEAN', note: '15% off until 31 March 2027, once per customer',
      name: 'Aligner Cleaner + Whitener', handle: 'aligner-cleaner-whitener',
      line: 'Give your dental appliances a deeper clean with our Aligner Cleaner + Whitener.' },

    { code: 'MINTBRUSH', note: '15% off until 31 March 2027, once per customer',
      name: 'Electric Sonic Toothbrush', handle: 'electric-sonic-toothbrush',
      line: 'Keep your teeth and gums feeling fresh and clean with the Caspersmile Sonic Electric Toothbrush.' }
  ]
};
