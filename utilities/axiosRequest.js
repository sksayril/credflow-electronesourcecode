const axios = require('axios');
const log = require('electron-log');
const callRenewToken = require('../api/renewToken');
const { getUserPath } = require('./helperFunction');

var failedRequests = [];
const request = ({method, url, data, headers, path}) => {
    path = getUserPath();
    if (!method || !url || !headers) {
        throw new Error("Invalid Request ", url);
    }
    else if (!path) {
        throw new Error("Please Provide Path variable in all axios requests. ", url);
    }
    headers["platform"] = "Rainbow";
    headers["app_version"] = process.env.APP_VERSION;
   
    let config={
            method: method,
            url: url,
            data: data,
            headers: headers,
            maxContentLength: Infinity,
            maxBodyLength: Infinity,
        }
    try {
        return axios(config).catch((error) => {
            const originalRequest = error.config
            const checkIfAgainHitting = failedRequests.some(_req => _req === originalRequest.url);
            log.warn("Got Error in Request ",originalRequest.url, " ", error.response && error.response.status);
            if (error.response) log.error('Response Error: ', error.response.data)
            if (error.response && error.response.status === 401 && (originalRequest.url.includes('/login') || originalRequest.url.includes('renew-token') || originalRequest.url.includes('logout') || checkIfAgainHitting)) {
                failedRequests = [];
                return Promise.reject(error);
            }
            else if (error.response && error.response.status === 401) {
                failedRequests.push(originalRequest.url);
                log.info("caliing renew token", path, originalRequest.url );
                return callRenewToken({ path, originalRequest });
            }

            if(error?.response?.status == 422) throw new Error(error.response.data)
            return new Error("Something went wrong")
        });
    } catch (error) {
        log.warn("Error in Requesting Server(axios)", JSON.stringify(error, null, 2));
        return Promise.reject(error);
    }
};

module.exports = request;
