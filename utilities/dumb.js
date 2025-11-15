const axios = require('./axiosRequest');
const { updateSettings } = require('./updateSettings');
const { fetchUserPath, fetchAccessToken } = require('./helper');
const fs = require('fs');
const { sendLogs } = require('./sendlogs');
const { timer } = require('./adhocFunc');
const log = require('electron-log');
const { reverseSync, checkBusyConnection, deleteTmpBdsFile } = require('../api/busyApi');

//Follow instructions from server
async function followInstructionFromResponse(data, calledFrom) {
    let settings = data.settings;
    let mainSteps = data.mainsteps;
    if (settings) {
        setNewSettings(settings);
    }
    
    const checkConnection = await checkBusyConnection();
    if(checkConnection instanceof Error){
        log.error(`Cannot connect to busy = ${conn.message}`);

        return true;
    }

    return executeInstructions(mainSteps, calledFrom)
        .then(() => {
            return settings;
        })
        .catch((err) => {
            throw err;
        });
}

//Set new settings in ENV variables
function setNewSettings(settings) {
    updateSettings(JSON.stringify(settings), false);
}

async function executeInstructions(mainSteps, calledFrom) {
    const errors = [];
    for (const j in mainSteps) {
        const element = mainSteps[j];
        let onError = element.onError;
        let onSuccess = element.onSuccess;
        let steps = element.strategy;
        let orgId = element.orgId;
        let apiData = Array.apply(null, Array(steps.length)).map(function () {}); //Can be converted to map

        for (const i in steps) {
            try {
                await followStep(steps[i], apiData, i, orgId, calledFrom);
            } catch (err) {
                sendLogs({
                    message: `Error during ${calledFrom} for OrgId: ${orgId} on step ${i}: ${err}`
                });
                errors.push(err);
                if (onError) {
                    axiosRequest(
                        'POST',
                        onError.endpoint,
                        {
                            error: apiData[i],
                            message: `Error during ${calledFrom} on step ${i} for orgId: ${orgId}`
                        },
                        onError.headers,
                        0,
                        orgId
                    );
                }
                break;
            }
        }

        if (errors.length == 0) {
            if (onSuccess) {
                axiosRequest(
                    'POST',
                    onSuccess.endpoint,
                    { message: `Steps for ${calledFrom} completed succcessfully for orgId: ${orgId}` },
                    onSuccess.headers,
                    0,
                    orgId
                );
            }
        }
    }
    if (errors.length > 0) {
        sendLogs({
            message: `Error in ${calledFrom} while executing instructions : ${JSON.stringify(errors)}`
        });
        throw errors;
    }
    return true;
}

async function followStep(step, apiData, i, orgId, calledFrom) {
    try {
        if (step.type === 'apicall') {
            log.info(`${calledFrom} for OrgId: ${orgId} On step ${i}: apicall to ${step.app}`);
            let apicall = step.apicall;
            let reqdata;
            if (typeof apicall.reqBody === 'number') {
                reqdata = apiData[apicall.reqBody];
            } else {
                reqdata = apicall.reqBody;
            }
            if (Array.isArray(reqdata)) {
                let stepArr = [];
                if (step.app && step.app === 'busy') {
                    for (const k in reqdata) {
                        log.info(
                            `${calledFrom} for OrgId: ${orgId} On sub step of ${i}. Executing ${k - 1 + 2} of ${
                                reqdata.length
                            }: apicall to ${step.app}`
                        );
                        
                        const data = {
                            sqlServer : process.env.sqlServer,
                            sqlUsername: process.env.sqlUsername,
                            sqlPassword: process.env.sqlPassword,
                            busyPath : process.env.busyPath,
                            accessDataPath: process.env.busyDatabasePath, 
                            accessPassword: process.env.accessPassword, 
                            accountingSoftwareDB: process.env.accountingSoftwareDB,
                            xml: reqdata[k].xml ,
                            financialYear: reqdata[k].financialYear,
                            companyCode: reqdata[k].companyCode,
                            vchType: reqdata[k].vchType,
                            xmlType: reqdata[k].xmlType
                        };
                    
                        const busyResp = await reverseSync(data);
                        await deleteTmpBdsFile();
                        stepArr.push({
                            xml: busyResp,
                            metadata: reqdata[k].metadata
                        });
                    }
                } else if (step.app && step.app === 'bifrost') {
                    for (const k in reqdata) {
                        log.info(
                            `${calledFrom} for OrgId: ${orgId} On sub step of ${i}. Executing ${k - 1 + 2} of ${
                                reqdata.length
                            }: apicall to ${step.app}`
                        );
                        const bifrostResp = await axiosRequest(
                            apicall.method || 'post',
                            apicall.endpoint,
                            reqdata[k],
                            apicall.headers,
                            0,
                            orgId
                        );
                        stepArr.push({
                            xml: bifrostResp,
                            metadata: reqdata[k].metadata
                        });
                    }
                } else {
                    for (const k in reqdata) {
                        log.info(
                            `${calledFrom} for OrgId: ${orgId} On sub step of ${i}. Executing ${k - 1 + 2} of ${
                                reqdata.length
                            }: apicall to ${step.app}`
                        );
                        
                        const data = {
                            sqlServer : process.env.sqlServer,
                            sqlUsername: process.env.sqlUsername,
                            sqlPassword: process.env.sqlPassword,
                            busyPath : process.env.busyPath,
                            accessDataPath: process.env.busyDatabasePath, 
                            accessPassword: process.env.accessPassword, 
                            accountingSoftwareDB: process.env.accountingSoftwareDB,
                            xml: reqdata[k].xml ,
                            financialYear: reqdata[k].financialYear,
                            companyCode: reqdata[k].companyCode,
                            vchType: reqdata[k].vchType,
                            xmlType: reqdata[k].xmlType
                        };
                    
                        const busyResp = await reverseSync(data);
                        await deleteTmpBdsFile();
                        stepArr.push({
                            xml: busyResp,
                            metadata: reqdata[k].metadata
                        });
                    }
                }
                apiData[i] = stepArr;
            } else {
                if (step.app === 'bifrost') {
                    apiData[i] = await axiosRequest(
                        apicall.method || 'post',
                        apicall.endpoint,
                        { data: reqdata, orgId: orgId },
                        apicall.headers,
                        0,
                        orgId
                    );
                } else {
                    apiData[i] = await axiosRequest(
                        apicall.method || 'post',
                        apicall.endpoint,
                        reqdata,
                        apicall.headers,
                        0,
                        orgId
                    );
                }
            }
        } else if (step.type === 'parse') {
            log.info(`${calledFrom} for OrgId: ${orgId} On step ${i}: parse ${step.parse.fnName}`);
            let parse = step.parse;
            let parsefn = parse.fnName;
            let parsedata;
            let extras = {
                fileName: parse.fileName
            };
            if (typeof parse.data === 'number') {
                parsedata = apiData[parse.data];
            } else if (Array.isArray(parse.data)) {
                parsedata = [];
                for (const j in parse.data) {
                    parsedata.push(apiData[parse.data[j]]);
                }
            } else if (typeof parse.data === 'object') {
                parsedata = {};
                for (const j in parse.data) {
                    if (typeof parse.data[j] === 'number') {
                        parsedata[j] = apiData[parse.data[j]];
                    } else {
                        parsedata[j] = parse.data[j];
                    }
                }
            } else {
                parsedata = [];
                for (const j in parse.data) {
                    parsedata.push(apiData[parse.data[j]]);
                }
            }
            let parsedData = parseData(parsedata, parsefn, extras);
            apiData[i] = await parsedData;
        }
    } catch (err) {
        apiData[i] = err;
        throw err;
    }
}

async function parseData(data, fnName, extras) {
    if (fnName === 'xmltojson') {
        if (Array.isArray(data)) {
            let dataArr = [];
            for (const i in data) {
                let jsonData = data[i].xml;
                dataArr.push({
                    xml: jsonData,
                    metadata: data[i].metadata
                });
            }

            return dataArr;
        } else {
            return data;
        }
    }  else if (fnName === 'concatArr') {
        if (!Array.isArray(data)) {
            return data;
        }
        let groupDataXML = '';
        let groupDataChunk;
        for (const i in data) {
            groupDataChunk = (data[i].xml + '').concat();
            groupDataXML = groupDataXML + groupDataChunk.substring(10, groupDataChunk.length - 13);
        }
        return '<ENVELOPE>' + groupDataXML + '</ENVELOPE>';
    } else if (fnName === 'writeToFile') {
        const fpath = data[0];
        const dataToWrite = data[1];
        const fileName = extras.fileName;
        return fs.writeFileSync(fpath + '\\' + fileName, dataToWrite, function (err) {
            if (err) {
                sendLogs({
                    message: `Error occured while writing ${fileName} data = ${err.message}`
                });
                throw err;
            } else {
                return true;
            }
        });
    } else if (fnName === 'readRevSyncFile') {
        return readRevSyncFile();
    } else if (fnName === 'deleteAcknowledged') {
        const currFileContent = readRevSyncFile();
        const ackData = data;
        const ackDataSet = new Set();
        let newData = [];
        for (const ackDataItem of ackData) {
            ackDataSet.add(`${ackDataItem.metadata.type}${ackDataItem.metadata.orgId}${ackDataItem.metadata.id}`);
        }
        for (const currFileContentItem of currFileContent) {
            if (
                !ackDataSet.has(
                    `${currFileContentItem.metadata.type}${currFileContentItem.metadata.orgId}${currFileContentItem.metadata.id}`
                )
            ) {
                newData.push(currFileContentItem);
            }
        }
        writeRevSyncFile(newData);
        return newData;
    } else if (fnName === 'findNonDuplicate') {
        const fileData = data[0];
        const serverData = data[1];
        const fileDataSet = new Set();
        for (const fileDataItem of fileData) {
            fileDataSet.add(`${fileDataItem.metadata.type}${fileDataItem.metadata.orgId}${fileDataItem.metadata.id}`);
        }
        let result = [];
        for (const voucher of (serverData || [])) {
            if (!fileDataSet.has(`${voucher.metadata.type}${voucher.metadata.orgId}${voucher.metadata.id}`)) {
                result.push(voucher);
            }
        }
        return result;
    } else if (fnName === 'appendDataToRevSyncFile') {
        return appendDataToRevSyncFile(data);
    }
}

const appendDataToRevSyncFile = (data) => {
    const currFileContent = readRevSyncFile();
    const tallyData = data;
    let newData = currFileContent.concat(tallyData);

    writeRevSyncFile(newData);
    return newData;
};

const readRevSyncFile = () => {
    const path = fetchUserPath();
    if (!fs.existsSync(path + '\\app_files')) {
        fs.mkdirSync(path + '\\app_files');
    }
    const revSyncFilePath = `${path}\\app_files\\revSyncFile.txt`;
    if (!fs.existsSync(revSyncFilePath)) {
        return [];
    }
    try {
        return JSON.parse(fs.readFileSync(revSyncFilePath));
    } catch (err) {
        sendLogs({
            message: `Error while reading revSyncFile: ${err.message}`
        });
        return [];
    }
};

const writeRevSyncFile = (data) => {
    const path = fetchUserPath();
    if (!fs.existsSync(path + '\\app_files')) {
        fs.mkdirSync(path + '\\app_files');
    }
    const revSyncFilePath = `${path}\\app_files\\revSyncFile.txt`;
    return fs.writeFileSync(revSyncFilePath, JSON.stringify(data), function (err) {
        if (err) {
            sendLogs({
                message: `Error occured while writing to revSyncFile = ${err.message}`
            });
            throw err;
        } else {
            return true;
        }
    });
};

async function axiosRequest(method, url, data, headers, retry, orgId) {
    let path = fetchUserPath();
    let accessToken = await fetchAccessToken();
    if (!headers) {
        headers = {
            'Content-Type': 'application/json'
        };
    }
    if (headers.Authorization) {
        headers.Authorization = accessToken;
    }
    if (orgId) {
        headers.organizationId = orgId;
    } else {
        headers.organizationId = 0;
    }
    await timer(parseInt(process.env.delayTime) || 0); // Adding wait between consecutive axios requests
    return axios({
        url: url,
        method: method,
        data: data,
        headers: headers,
        path: path
    })
        .then((response) => {
            return response.data;
        })
        .catch((error) => {
            sendLogs({
                message: `Error while requesting ${url} . Got error: ${error.message}`
            });
            if (retry < 3) {
                return axiosRequest(method, url, data, headers, ++retry, orgId);
            } else {
                throw error;
            }
        });
}

module.exports = {
    dumb: {
        followInstructionFromResponse
    }
};
