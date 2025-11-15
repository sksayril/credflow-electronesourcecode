const parseString = require('xml2js').parseStringPromise;

const parseXMLToJSON = (xmlString) => {
    return new Promise((resolve,reject)=>{
        parseString(xmlString).then((ans)=>{
            resolve(ans);
        }).catch((err)=>{
            reject(err);
        })
    });
};

module.exports = {
    parseXMLToJSON
};
