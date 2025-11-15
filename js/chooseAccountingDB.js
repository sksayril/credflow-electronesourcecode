document.addEventListener('DOMContentLoaded', () => {
    const { ipcRenderer } = require('electron');
    const sentry = require('@sentry/electron');
    sentry.init({ dsn: process.env.SENTRY_DSN });
    $('#msAccess').prop('checked', true);
    $('.chb').on('change', function () {
        $('.chb').prop('checked', false);
        $(this).prop('checked', true);
    });

    $('#submit').on('click', () => {
        if ($('#msAccess').prop('checked')) {
            ipcRenderer.send('accountingSoftwareDB', 'msAccess');
        } else {
            ipcRenderer.send('accountingSoftwareDB', 'msSql');
        }
    });
});
