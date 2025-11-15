const returnNewSession = (time = 30*60*1000) =>
{
    return process.env.DSA_BYPASS_KEY;
}

module.exports = {
    returnNewSession
}