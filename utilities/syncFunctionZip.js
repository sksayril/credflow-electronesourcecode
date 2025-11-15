const log = require("electron-log");
const fs = require("fs");
const axios = require('./axiosRequest');
const moment = require("moment-timezone");
const path = require('path');
const { returnNewSession } = require('../utilities/encryptValidateSession');
const { parseXMLToJSON } = require('../utilities/xml2json');


log.transports.console.format = '{h}:{i}:{s} {text}';

const xmlEncode = (data) => {
    data = data.indexOf("&") !== -1 ? data.replace(new RegExp("&", 'g'), "&amp;") : data;
    data = data.indexOf(">") !== -1 ? data.replace(new RegExp(">", 'g'), "&gt;") : data;
    data = data.indexOf("<") !== -1 ? data.replace(new RegExp("<", 'g'), "&lt;") : data;
    data = data.indexOf("'") !== -1 ? data.replace(new RegExp("'", 'g'), "&apos;") : data;
    data = data.indexOf("\"") !== -1 ? data.replace(new RegExp("\"", 'g'), "&quot;") : data;

    return data;

};

const loadFromSyncMap = async (waitingQueue, syncMap, fetchCompaniesAndCreateSyncMap) => {
    //loads GUID'S of companies from map to waiting Queue , whose time is up ....
    try {

        let map = await fetchCompaniesAndCreateSyncMap();

        if (map && map.size > 0) {
            map.forEach((value, key) => {
                if (syncMap.has(key)) {
                    let obj = syncMap.get(key);
                    obj.altVchId = value.altVchId;
                    obj.altMstId = value.altMstId;
                }
            });
        }

        let tempTime = moment().tz("Asia/Kolkata").valueOf();
        let arr = [];
        let diffArr = [];

        // what do you want to do ? ? ?



        syncMap.forEach((value, key) => {
            let syncObj = syncMap.get(key);
            log.debug(syncObj);
            let diff = tempTime - syncObj.expiry;
            if (syncObj.load) {
                if (diff >= 0) {
                    let t = diffArr[0] || 0;
                    if (t > diff) {
                        arr.unshift(key);
                        diffArr.unshift(diff);
                    }
                    else {
                        arr.push(key);
                        diffArr.push(diff);
                    }

                    //log.info("Loading false of these guid = " + key);
                    syncObj.load = false;
                }
            }
        });


        arr.forEach((val, index) => {
            waitingQueue.enqueue(val);
        });

    }
    catch (ex) {
        log.error(ex);
        log.error("Error in running loadFromSyncMap interval = " + ex.message);
    }
};

const createBulkVouchers = async (token) => {
    try {
        // fetch all vouchers first , which are not synced yet...
        let response = await axios({
            method: 'get',
            url: `${process.env.ENDPOINT}/api/view/getGeneratedReceipts/DesktopApp?excludeSynced=1`,
            headers: {
                'x-auth-token': token,
                'Content-Type': 'application/json',
                validatesession: returnNewSession(),
                'api_source': 'desktop',
            }
        });

        let { data } = response;

        let filePath = path.join(__dirname, '../XMLGetRequests/createVoucher.xml');
        let originalContent = fs.readFileSync(filePath, { encoding: 'utf8' });

        for (const voucher of data) {

            try {
                let content = originalContent;

                let a = voucher.Contact.Organization.name;
                let b = voucher.Contact.name;
                let c = voucher.TallyOrganizationDetail ? voucher.TallyOrganizationDetail.name : '';
                let d = voucher.note || ``;
                let e = voucher.voucherNumber || ``;
                let orgId = voucher.Contact.organizationId;

                if (a && b && c && orgId) {
                    a = xmlEncode(a);
                    b = xmlEncode(b);
                    c = xmlEncode(c);
                    d = xmlEncode(d);
                    e = xmlEncode(e);

                    let xmlContent = `<DESC>
                                    <STATICVARIABLES>
                                        <SVEXPORTFORMAT>$$$$SysName:XML</SVEXPORTFORMAT>
                                        <SVCURRENTCOMPANY>${a}</SVCURRENTCOMPANY>
                                    </STATICVARIABLES>
                                </DESC>`;

                    let billAllocations = ``;
                    if (voucher.matchedInvoices && voucher.matchedInvoices.length > 0) {
                        // this receipt is bill by bill reference
                        voucher.matchedInvoices.forEach((ele) => {
                            let x = ele.invoiceNumber;
                            x = xmlEncode(x);
                            billAllocations += `<BILLALLOCATIONS.LIST><NAME>${x}</NAME><BILLTYPE>Agst Ref</BILLTYPE><AMOUNT>${ele.payment}</AMOUNT></BILLALLOCATIONS.LIST>`;
                        });
                    }

                    let ledgerEntries = ``;
                    ledgerEntries += `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${b}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>${voucher.amount}</AMOUNT>${billAllocations ? billAllocations : ''}</ALLLEDGERENTRIES.LIST>`;
                    ledgerEntries += `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${c}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-${voucher.amount}</AMOUNT></ALLLEDGERENTRIES.LIST>`;

                    xmlContent += `<DATA>
                                    <TALLYMESSAGE>
                                        <VOUCHER>
                                            <DATE>${moment(voucher.date).format("YYYYMMDD")}</DATE>
                                            <NARRATION>${d || ``}</NARRATION>
                                            <ISOPTIONAL>yes</ISOPTIONAL>
                                            <VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>
                                            <VOUCHERNUMBER>${e}</VOUCHERNUMBER>
                                            ${ledgerEntries}    
                                        </VOUCHER>
                                    </TALLYMESSAGE>  
                            </DATA>`;

                    content = content.replace("xmlContent", xmlContent);

                    let res = await axios({
                        method: 'post',
                        url: `${process.env.IP}:${process.env.port}`,
                        data: content,
                        headers: {
                            'Content-Type': 'text/xml',
                            'responseType': 'text/xml',
                            'DISABLELOG': 'YES',
                        }
                    });

                    res.data = await parseXMLToJSON(res.data);

                    let envelope = res.data.ENVELOPE;
                    let status = envelope ? (envelope.HEADER ? parseInt(envelope.HEADER[0].STATUS[0]) : 0) : 0;
                    let lineError = envelope ? (envelope.BODY ? (envelope.BODY[0].DATA[0].LINEERROR ? envelope.BODY[0].DATA[0].LINEERROR[0] : "") : "") : "";

                    // status - 0 -> Error,  status - 1 -> Success
                    if (status === 1) {

                        let requestToServer = await axios({
                            method: 'post',
                            url: `${process.env.ENDPOINT}/api/create/resolveReceipts`,
                            data: {
                                receiptIds: [voucher.id]
                            },
                            headers: {
                                'Content-Type': 'application/json',
                                'x-auth-token': token,
                                'organization_id': orgId,
                                validatesession: returnNewSession(),
                                'api_source': 'desktop',
                            }
                        });

                    }

                    else if (status === 0) {

                        let requestToServer = await axios({
                            method: 'post',
                            url: `${process.env.ENDPOINT}/api/create/updateReceipts/desktopApp`,
                            data: {
                                receiptObject: [
                                    {
                                        id: voucher.id,
                                        error: lineError ? lineError : "Unknown Error",
                                        contactId: voucher.contactId,
                                        tallyOrganizationDetailId: voucher.tallyOrganizationDetailId,
                                        voucherNumber: voucher.voucherNumber,
                                        amount: voucher.amount,
                                        date: voucher.date,
                                        mode: voucher.mode,
                                        approved: voucher.approved,
                                        resolved: voucher.resolved,
                                        createdAt: voucher.createdAt,
                                        updatedAt: voucher.updatedAt,
                                    }
                                ]  
                            },
                            headers: {
                                'Content-Type': 'application/json',
                                'x-auth-token': token,
                                'organization_id': orgId,
                                validatesession: returnNewSession(),
                                'api_source': 'desktop',
                            }
                        });
                    }
                }
                else {
                    //log.info("Imported Voucher missing details = " + voucher.id);
                }
            } catch (err) {
                log.error('Import Voucher error = ' + voucher.id);
                log.error(JSON.stringify(err));
            }
        }

    }
    catch (ex) {
        log.error("Error in syncing Bulk Vouchers = " + JSON.stringify(ex));
        log.error(JSON.stringify(ex));
    }
};



module.exports = {
    loadFromSyncMap,
    createBulkVouchers,
};
