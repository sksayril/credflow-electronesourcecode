const axios = require('./axiosRequest');
const { dumb } = require('./dumb');
const { fetchAccessToken } = require('./helper');
const { sendLogs } = require('./sendlogs');

async function reverseSync(accessToken) {
    if (!accessToken) {
        accessToken = await fetchAccessToken();
    }
    return axios({
        method: 'get',
        headers: {
            Authorization: accessToken,
            'Content-Type': 'application/json',
            platform: 'Rainbow',
            api_source: 'desktop'
        },
        url: `${process.env.BIFROST_URL}/instructions/v2/reverse-sync-instructions`
    })
        .then(async (response) => {
            await dumb.followInstructionFromResponse(response.data, 'reverse sync');

            return response.data.settings;
        })
        .catch((err) => {
            if (Array.isArray(err)) {
                let errMessage = '';
                for (const error of err) {
                    errMessage += error.message + '. ';
                }
                sendLogs({ message: `Error in Reverse Sync: ${errMessage}` });

                throw new Error(errMessage);
            }
            sendLogs({ message: `Error in Reverse Sync: ${err.message}` });
            throw err;
        });
}

async function reverseSyncOneVoucher(voucher, voucherType, accessToken) {
    if (!accessToken) {
        accessToken = await fetchAccessToken();
    }
    return axios({
        method: 'post',
        headers: {
            Authorization: accessToken,
            'Content-Type': 'application/json',
            platform: 'Rainbow',
            api_source: 'desktop',
            organizationId: voucher.Contact.organizationId
        },
        url: `${process.env.BIFROST_URL}/instructions/v2/reverse-sync-one-voucher-instructions`,
        data: { voucher, voucherType }
    })
        .then(async (response) => {
            await dumb
                .followInstructionFromResponse(response.data, 'manual reverse sync')
                .then(() => {
                    return true;
                })
                .catch((err) => {
                    throw err;
                });
            return response.data.settings;
        })
        .catch((err) => {
            if (Array.isArray(err)) {
                let errMessage = '';
                for (const error of err) {
                    errMessage += error.message + '. ';
                }
                sendLogs({ message: `Error in Manual Reverse Sync: ${errMessage}` });

                throw new Error(errMessage);
            }
            sendLogs({ message: `Error in Manual Reverse Sync: ${err.message}` });
            throw err;
        });
}

module.exports = {
    followInstructions: {
        reverseSync,
        reverseSyncOneVoucher
    }
};
