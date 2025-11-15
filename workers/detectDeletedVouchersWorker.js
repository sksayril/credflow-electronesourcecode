const {workerData,parentPort} = require('worker_threads');
const log = require("electron-log");
const { sendLogs } = require('../utilities/sendlogs');
log.transports.console.format = '{h}:{i}:{s} {text}';


try{

    //handle error response from tally..
//console.log("Iam Here");
    let deletedInvoices = ['a','b'];
//console.log(workerData.invoicesFromTally);
    parentPort.postMessage(deletedInvoices);

}catch(ex){
    // console.log("Exception in worker thread .. = ",ex);
    sendLogs({
        message: `Exception in worker thread = ${JSON.stringify(ex)}`
    })
    process.exit(10);
    //use electron - log if you can...
}finally {
    //exit the worker thread...
    process.exit(0);
}