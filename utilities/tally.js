const axios = require('./axiosRequest');

exports.sendDataToTally = async (data) => {
    return axios({
        method: 'post',
        url: `${process.env.IP}:${process.env.port}`,
        data: data,
        headers: {
            'Content-Type': 'text/xml',
            'responseType': 'text/xml',
            'DISABLELOG': 'YES',
        }
    });
}
