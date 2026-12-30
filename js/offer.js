/* What the game gives away, and the words around it.

   THIS IS THE ONLY FILE TO CHANGE for the amounts, the levels that win them, the codes, and the note at the start.

   ONLY THE HIGHEST PRIZE COUNTS. They do not add up: winning £10 replaces the £5, and winning £30 replaces the £10. Whoever runs out of
   lives on the way to the £30 still has the £10. The game shows one code at a time, the highest.

   FAILING LEVEL 6 CLOSES IT FOR 24 HOURS. That is the  wait  below. Until it opens again, the £10 is what the player has to use.

   THE CODES BELOW ARE SAMPLES FOR THE PITCH. They do not exist in the shop, so they take nothing off at the checkout.
   While  live  is false the game says so above every code. Once real codes have been made, change  live: false  to  live: true
   and the popup gets a button that uses the code in the shop.

   Anybody can open this file on a website and read it. So real codes need an end date and a limit on how often they can be used. */
window.CS = window.CS || {};
CS.OFFER = {
  live: false,
  home: 'https://caspersmile.uk',

  /* level: 1 to 6, lowest first, and each prize worth more than the one before. amount: shown as solid 3D numbers, so only figures, a point and the signs £ $ € %
     wait: how many hours a level stays closed for whoever runs out of lives on it. Without it, a level can be tried again straight away
     oneTry: false means that after the wait the amount can still be won. true means a failed try loses it for good: after the wait the level is only
     there to play, and the player keeps the prize they already have */
  prizes: [
    { level: 1, amount: '£5', code: 'MINT5' },
    { level: 3, amount: '£10', code: 'MINT10' },
    { level: 6, amount: '£30', code: 'MINT30', wait: 24, oneTry: false }
  ],

  /* the still popup on the opening screen. Its picture shows the three highest amounts from the list above. show: false leaves the popup out */
  popup: { show: true, title: 'Major discounts', line: 'Clear the level to win the discount.' },

  /* the note before the game starts. rule: the lines under the title. \n starts a new line. If you change  wait  or  oneTry  above, change it here too:
     with oneTry: true the last line could be  One try at the £30. Fail it and you keep the £10. */
  note: { title: 'What we’re offering for free', rule: 'You keep the highest discount you win.\nDiscounts can’t be combined.\nFail level 6? Try again after 24 hours.', button: 'Agree' },

  /* the screen after it. keys: on a computer. thumbs: on a phone */
  how: { title: 'How to play', keys: 'Press the arrow keys to move.', thumbs: 'Slide your thumb the way you want to go.', button: 'Start game' }
};
