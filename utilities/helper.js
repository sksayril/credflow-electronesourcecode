const { app } = require('electron');
const { getInProgress } = require('./globalVariables');
const fs = require('fs');
const { sendLogs } = require('./sendlogs');

const fetchUserPath = () => {
    const path = app.getPath('userData');
    return path;
};

const fetchAccessToken = async () => {
    try {
        let authorization = fs.readFileSync(app.getPath('userData') + '\\app_files\\login.txt', 'utf8');
        return authorization.split(':')[0];
    } catch (err) {
        sendLogs({
            message: `Error in reading token file: ${err.message}`
        });
        return '';
    }
};

const handleInProgress = async (message) => {
    return new Promise((resolve) => {
        const inProgress = getInProgress();
        if (inProgress) {
            setTimeout(async () => {
                const result = await handleInProgress(message);
                return resolve(result);
            }, 10000);
        } else {
            return resolve(true);
        }
    });
};

module.exports = {
    fetchUserPath,
    handleInProgress,
    fetchAccessToken,
};
