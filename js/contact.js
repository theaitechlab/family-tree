/* "Contact us": shows the address, so it can be copied where no email app is set up */
import { CONTACT_EMAIL } from './config.js';

const a = document.createElement('a');
a.href = 'mailto:' + CONTACT_EMAIL + '?subject=' + encodeURIComponent('Chinar Family Tree');
a.textContent = CONTACT_EMAIL;
document.getElementById('contact').append('Contact us: ', a);
