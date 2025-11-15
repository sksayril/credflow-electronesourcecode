document.addEventListener('DOMContentLoaded', () => {
    const { ipcRenderer } = require('electron');
    const sentry = require('@sentry/electron');
    sentry.init({ dsn: process.env.SENTRY_DSN });
    $('#tallyButton').prop('checked', true);
    $('.chb').on('change', function () {
        $('.chb').prop('checked', false);
        $(this).prop('checked', true);
    });

    $('#submit').on('click', () => {
        if ($('#tallyButton').prop('checked')) {
            ipcRenderer.send('accountingSoftware', 'tally');
        } else {
            ipcRenderer.send('accountingSoftware', 'busy');
        }
    });
});
