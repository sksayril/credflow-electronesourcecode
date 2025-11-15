const axios  = require('./axiosRequest');
const moment = require('moment-timezone');
const fs = require('fs');
const log = require('electron-log');
const {app} = require('electron');
const { sendLogs } = require('./sendlogs');

log.transports.console.format = '{h}:{i}:{s} {text}';

const fetchCompaniesAndCreateSyncMap = async () => {

    let authorization = fs.readFileSync(app.getPath('userData') + "\\app_files\\login.txt", "utf8");
    const token = authorization.split(":")[0];
    if (authorization instanceof Error)
    {
        sendLogs({
            message:"Error in reading token file"
        })
        return false;
    }

    if(!authorization)
    {
        return false;
    }
    else
    {
        let temp = await axios({
            method : 'get',
            url : process.env.ENDPOINT+'/api/tallyRoutes/getCompanyAlterId/desktop',
            headers : {
                'Content-Type' : 'application/json',
                'api_source': 'desktop',
                'platform': "Rainbow",
                'Authorization': token
            }
        });

        if(temp instanceof Error)
        {
            sendLogs({
                message:`Unable to fetch information of alterIds of companies = ${temp.message}`
            })
            return false;
        }

        let data = temp.data;
        let syncMap = new Map();

        data.map((obj)=>{

            let identifier = obj.organization.orgId;

            syncMap.set(identifier,{
                altVchId : obj.organization.altVchId,
                altMstId : obj.organization.altMstId,
                companyGuid : obj.organization.tallyGuid,
                companyName : obj.organization.name,
                createdDate : obj.organization.createdDate,   //company books from..
                expiry : moment().tz("Asia/Kolkata").valueOf(),
                load : false,
            });
        });

        return syncMap;
    }
};


module.exports = {
  fetchCompaniesAndCreateSyncMap,
};