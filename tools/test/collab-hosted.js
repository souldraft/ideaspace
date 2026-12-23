// #12: every check of collab.js again, on the hosted relay's own code, in a room that forgets everything after each message.
process.env.RELAY_KIND = 'hosted'; process.env.SLEEPY = '1'; require('./collab.js');
