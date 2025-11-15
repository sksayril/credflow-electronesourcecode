const axios = require("axios");
const fs = require("fs");
const log = require('electron-log');
const { fetchMainWindow } = require('../utilities/helperFunction');

var cancelRequests = [];
let accessToken = "";
let refreshToken = "";
const callRenewToken = ({ path, originalRequest }) => {
    try {
        log.info("Calling Renew Token ", path);

        const authorization = fs.readFileSync(path + "\\app_files\\login.txt", "utf8");
        accessToken = authorization.split(":")[0];
        refreshToken = authorization.split(":")[1];


        const cancelToken = axios.CancelToken.source();
        cancelRequests.push(cancelToken);
        let config = {
                url: `${process.env.ODIN_URL}/renew-token`,
                method: "get",
                headers: {
                    Authorization: refreshToken,
                    app_version: process.env.APP_VERSION
                },
                cancelToken: cancelToken.token
            }

        return axios(config).then(response => {
                const { authorization } = response.headers;
                accessToken = authorization;
                const authString = accessToken + ":" + refreshToken;
                fs.writeFile(path + "\\app_files\\login.txt", authString, function (err) {
                    if (err) {
                        log.warn("Error writing new access token in login.txt")
                        return err;
                    }
                });
                //cancelling all the previous renew-token requests
                for (let i = cancelRequests.length - 1; i >= 0; i--) {
                    cancelRequests[i].cancel();
                    cancelRequests.pop();
                }
                log.info("New Access Token Generated Successfully!", accessToken);
                //Executing request with New Access Token
                originalRequest.headers.Authorization = accessToken;
                originalRequest.maxContentLength= Infinity;
                originalRequest.maxBodyLength= Infinity;
   
                return axios(originalRequest);

            }).catch((_err) => {
                //Executing cancelled request with New Access Token
                originalRequest.headers.Authorization = accessToken;
                originalRequest.maxContentLength= Infinity;
                originalRequest.maxBodyLength= Infinity;

                if (axios.isCancel(_err))
                    return axios(originalRequest);
                else if(_err.response.status===401){
                    log.info("Successfully logged out due to Session Expired",_err.response.status);
                    fs.unlink(path + "\\app_files\\login.txt", (err) => {
                        if (err) 
                            log.warn("Cannot delete token file.. = " + err.message);
                    });
                    const localWindow = fetchMainWindow();
                    localWindow.loadFile("./views/login.html");
                }
                return _err;
            });
    }
    catch (error) {
        log.warn("Error in renew token", error);
        return error;
    }
};

module.exports = callRenewToken;
