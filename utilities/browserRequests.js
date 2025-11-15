const axios = require('../utilities/axiosRequest');
const busyApi = require('../api/busyApi');
const { sendLogs } = require('./sendlogs');
const { fetchAccessToken } = require('./helper');
const { getDecryptedPassword, getEncryptedPassword } = require('./helperFunction');

const addCompanyRequest = async (path) => {
    const accessToken = await fetchAccessToken();
    let p1 = new Promise((resolve, reject) => {
        axios({
            method: 'get',
            url: `${process.env.ENDPOINT}/api/view/getCompanies/desktop`,
            headers: {
                'Content-Type': 'application/json',
                api_source: 'desktop',
                platform: 'Rainbow',
                Authorization: accessToken
            },
            path
        })
            .then((response) => resolve(response.data))
            .catch((err) => {
                sendLogs({
                    message: `Error while fetching companies of user: ${err.message}`
                });
                reject(err);
            });
    });
    let p2 = new Promise((resolve, reject) => {
        let companyFromTally = new Promise((resolve, reject) => {
            if (process.env.accountingSoftware == 'busy') {
                busyApi
                    .getCompanyDetails({
                        busyPath: process.env.busyPath, 
                        accessDataPath: process.env.busyDatabasePath, 
                        accessPassword: process.env.accessPassword, 
                        accountingSoftwareDB: process.env.accountingSoftwareDB, 
                        sqlServer: process.env.sqlServer,
                        sqlUsername: process.env.sqlUsername,
                        sqlPassword: process.env.sqlPassword
                    })
                    .then((response) => {
                        resolve(response);
                    })
                    .catch((err) => {
                        console.error(err)
                        sendLogs({
                            message: `Error while fetching companies from busy: ${err.message}`
                        });
                        reject(err);
                    });
            } 
        });

        let companyFromTallyGST = new Promise((resolve, reject) => {
            if (process.env.accountingSoftware == 'busy') {
                resolve([]);
            }
            
        });

        Promise.all([companyFromTally, companyFromTallyGST])
            .then((values) => {
                resolve(values);
            })
            .catch((err) => {
                reject(err);
            });
    });

    const data = await Promise.all([p1, p2])
        .then(async (res) => {
            let companyArr = [];
            let companyDetailsFromServer = res[0];
            let companyFromTally = res[1][0];
            //find out and find which companies are synced and which new companines are available

            //make map from companyDetails from Server
            let map = new Map();
            for (let i = 0; i < companyDetailsFromServer.length; i++) {
                let ele = companyDetailsFromServer[i];
                map.set(ele.orgId, ele.lastTallySync);
            }

            if (process.env.accountingSoftware == 'busy') {
                for (let companyObject of companyFromTally) {

                    if (
                        !map.has(companyObject.COMPANYGUID[0]) &&
                        !map.has(companyObject.COMPANYGUID[0] + '~' + companyObject.COMPANY[0])
                    ) {
                        companyArr.push({
                            COMPANYCODE: companyObject.COMPANYCODE,
                            COMPANY: companyObject.COMPANY,
                            COMPANYFORMALNAME: companyObject.COMPANYFORMALNAME,
                            COMPANYGUID: companyObject.COMPANYGUID,
                            GST: companyObject.GST && companyObject.GST[0],
                            NUMBEROFLEDGERS: companyObject.NUMBEROFLEDGERS && companyObject.NUMBEROFLEDGERS[0],
                            COMPANYLASTVOUCHERDATE: companyObject.COMPANYLASTVOUCHERDATE,
                            CMPVCHALTERID: companyObject.CMPVCHALTERID,
                            FINANCIAL_YEARS: companyObject.FINANCIAL_YEARS,
                            BOOKSFROM: companyObject.BOOKSFROM
                        });
                    }
                }
            }


            if (companyArr.length == 0) {
                return { data: [], arr: companyArr, error: null };
            } else {
                const accessToken = await fetchAccessToken();
                return axios({
                    method: 'post',
                    url: `${process.env.BIFROST_URL}/organization/get-eligible-organizations`,
                    data: companyArr,
                    headers: {
                        Authorization: accessToken,
                        'Content-Type': 'application/json',
                        platform: 'Rainbow',
                        api_source: 'desktop'
                    },
                    path: path
                })
                    .then((response) => {
                        return { data: response.data, arr: companyArr, error: null };
                    })
                    .catch((err) => {
                        sendLogs({
                            message: `Error while fetching eligible organizations from server: ${err.message}`
                        });
                        return { data: null, error: { message: err.message } };
                    });
            }
        })
        .catch((err) => {
            sendLogs({
                message: `Some error occurred , Please ensure Internet and Busy} is running = ${err.message}`
            });
            return { data: null, error: { message: err.message } };
        });
    return data;
};

const listAllCompanies = async (path) => {
    const accessToken = await fetchAccessToken();
    return axios({
        method: 'get',
        url: `${process.env.MJOLNIR_URL}/organization/list-all`,
        headers: {
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        path
    })
        .then(async function (response) {
            let guidSet = [];
            let companyFromTally;

            if (process.env.accountingSoftware == 'busy') {
                const companies = await busyApi.getCompanyDetails({
                    busyPath: process.env.busyPath, 
                    accessDataPath: process.env.busyDatabasePath, 
                    accessPassword: process.env.accessPassword, 
                    accountingSoftwareDB: process.env.accountingSoftwareDB, 
                    sqlServer: process.env.sqlServer,
                    sqlUsername: process.env.sqlUsername,
                    sqlPassword: process.env.sqlPassword });

                for (const companyObject of companies) {
                    for( const financialYear of companyObject?.FINANCIAL_YEARS){
                        let identifier = `${companyObject.COMPANYGUID[0].trim()}~${companyObject.COMPANY[0].trim()}-[${financialYear.year}]`;
                        guidSet.push(identifier);
                    }
                }

                for (let index in response.data) {
                    response.data[index]['financialYear'] = response.data[index]['financialYear'];
                    response.data[index]['password'] = getDecryptedPassword(response.data[index]['username'], response.data[index]['password']) || "";
                    response.data[index]['isConnectedToTally'] = guidSet.indexOf(response.data[index]['tallyGuidName']);
                }
            } 

            return {
                error: null,
                response: { data: response.data || undefined, error: response.error || undefined },
                data: { guidSet, results: response.data }
            }
        })
        .catch((err) => {
            sendLogs({
                message: `Cannot fetch organizations from server =  ${err.message}`
            });
            return {
                error: {
                    message: err.message,
                    code: err.code,
                    response: {
                        data: err.response ? err.response.data : err.message
                    }
                },
                response: null,
                data: null
            }


        });

};

const updateCredentials = async (path, uniqueIdentifer, username, password, companyCode) => {
    password = getEncryptedPassword(username, password)
    const accessToken = await fetchAccessToken();
    return axios({
        method: 'post',
        url: `${process.env.BIFROST_URL}/update-company-credentials`,
        data: { uniqueIdentifer, username, password, companyCode },
        headers: {
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        path
    })
        .then(async function (response) {
            return true;
        })
        .catch((err) => {
            sendLogs({ message: `unable to update company credentals to server =  ${err.message}` });
            return false;
        });
}

const currentUser = async (path) => {
    const accessToken = await fetchAccessToken();
    return axios({
        method: 'get',
        url: process.env.ENDPOINT + '/api/view/currentuser/desktop',
        headers: {
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        path
    })
        .then(async function (response) {
            const { data } = response;
            return { error: null, data: data };
        })
        .catch((err) => {
            sendLogs({ message: `cannot fetch user information from server =  ${err.message}` });
            return { error: err, data: null };
        });
};

const deleteCompany = async (path, companyObject) => {
    const accessToken = await fetchAccessToken();

    return axios({
        method: 'DELETE',
        url: process.env.SYNC_ENDPOINT + '/api/tallyRoutes/alterOrganization/desktop',
        data: {},
        headers: {
            'Content-Type': 'application/json',
            organizationId: companyObject.id,
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        path
    })
        .then((res) => {
            return { error: null, data: res.data };
        })
        .catch((err) => {
            sendLogs({
                message: `Error while deleting company ${companyObject.name}: ${err.message}`
            });
            return { error: { message: err.message }, data: null };
        });
};

const getGeneratedReceipts = async (path) => {
    const accessToken = await fetchAccessToken();
    return axios({
        method: 'get',
        url: process.env.ENDPOINT + '/api/view/getGeneratedReceipts/DesktopApp/desktop',
        headers: {
            'Content-Type': 'application/json',
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        path
    })
        .then((res) => {
            return {
                error: null,
                data: res.data
            };
        })
        .catch((err) => {
            sendLogs({
                message: `Cannot fetch vouchers from server: ${err.message}`
            });
            return {
                error: {
                    message: err.message,
                    code: err.code,
                    response: {
                        data: err.response ? err.response.data : err.message
                    }
                },
                data: null
            };
        });
};

const login = async (path, args) => {
    return axios({
        method: 'post',
        url: `${process.env.ODIN_URL}/login`,
        data: {
            userName: args.userName,
            password: args.password,
            appVersion: args.appVersion
        },
        headers: {
            'Content-Type': 'application/json',
            api_source: 'desktop',
            platform: 'Rainbow'
        },
        path
    })
        .then((response) => {
            return {
                error: null,
                response: { data: response.data, status: response.status, statusText: response.statusText, headers: response.headers }
            };
        })
        .catch((err) => {
            return {
                error: {
                    message: err.message,
                    code: err.code,
                    response: {
                        status: err.response.status || 401,
                        data: err.response.data || err.message || "unknown error occured",
                    }
                },
                response: null
            };
        });
};

const logout = async (path) => {
    const accessToken = await fetchAccessToken();

    return axios({
        method: 'get',
        url: `${process.env.ODIN_URL}/logout`,
        headers: {
            'Content-Type': 'application/json',
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        path
    })
        .then((res) => {
            return {
                error: null,
                data: res
            };
        })
        .catch((err) => {
            return {
                error: {
                    message: err.message,
                    response: {
                        data: err.response ? err.response.data : err.message
                    }
                },
                data: null
            };
        });
};

const changeOrgName = async (path, args) => {
    const { oldName, newName } = args;
    const accessToken = await fetchAccessToken();
    return axios({
        method: 'post',
        url: process.env.ENDPOINT + '/api/tallyRoutes/changeOrgName/desktop',
        data: {
            newName
        },
        headers: {
            'Content-Type': 'application/json',
            organizationId: oldName,
            api_source: 'desktop',
            platform: 'Rainbow',
            Authorization: accessToken
        },
        path
    })
        .then((res) => {
            return {
                error: null,
                response: { data: res.data }
            };
        })
        .catch((err) => {
            return {
                error: {
                    message: err.message
                },
                response: null
            };
        });
};

module.exports = {
    addCompanyRequest,
    listAllCompanies,
    currentUser,
    deleteCompany,
    getGeneratedReceipts,
    login,
    logout,
    changeOrgName,
    updateCredentials
};
