const axios = require('axios');

const request = (method, url, data, headers) =>
{
    if (!method || !url || !headers)
    {
        throw new Error("Invalid Request");
    }

    headers["app_version"] = process.env.APP_VERSION;

    if (data){
        let config = {
            method: method,
            url: url,
            data: data,
            headers: headers
        }
        return axios(config);
    }
    else {
        let config = {
            method: method,
            url: url,
            headers: headers
        }
        return axios(config);
    }
};


module.exports = request;
