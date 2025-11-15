const { userNotifications } = require("../utilities/notification");

document.addEventListener("DOMContentLoaded", () => {
	/**
	 *
	 *  Fetch tally companies available -- list the ones which are already synced.
	 *
	 * */

	/** Globally Declared Variables **/
	let companyDetailsArr = [];
	let financialYearMap = new Map();
	let financialYearSelectedMap = new Set();
	let currentCompany;
	let selectedCompanies = new Map(); // send orgId instead of guid , orgId contains companyName + companyGuid ....
	let companiesNameMap = new Map(); //key orgId -> value name
	let companyDetailsMap = new Map() //key orgId -> value companyDetails obj
	let interval = null;
	let interval2 = null;

	/** ---------------------------**/

	/** -------- Functions ------------ **/

	$("#loading-container").css("display", "block");

	const loadCompanies = () => {

		$("#load").css("display", "block");
		let parentDivTable = document.getElementById("list-renderer");
		
		ipcRenderer.send('addCompanyRequest')

		if(process.env.accountingSoftware == 'busy'){
			$('#companySyncProgressBox').html(`<div class="progress">
			<div class="progress-bar progress-bar-striped progress-bar-animated active" id="syncCompanyProgressBar" role="progressbar" style="width: 0%" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100"></div>
		  </div>`)
		}else{
			$('#companySyncProgressBox').html(`<div class="slider"><div class="line"></div><div class="subline inc"></div><div class="subline dec"></div></div><div id="list_status" style="margin-bottom: 10px;overflow-y: scroll !important;"></div>`)
		}

		ipcRenderer.on('addCompanyRequest', (event, args) => {
			if (args.error) {
				const err = args.error;
				//no companies found and show some error in popup
				$('#load').css('display', 'none');
				$('#notification-container').append(userNotifications('ERROR', err.message || `Either your ${process.env.accountingSoftware == 'busy' ? 'Busy' : 'Tally'} is not connected or internet is disconnected`));
				parentDivTable.innerHTML = `<p>Unable To Fetch Companies</p>`;
				$("#loading-container").css("display", "none");
			} else {
				const { data, arr} = args;
				companyDetailsArr = arr;
				companyDetailsArr && companyDetailsArr.map((companyDetail)=> {
					financialYearMap.set(`${companyDetail.COMPANY[0]}~${companyDetail.COMPANYCODE[0]}`, companyDetail.FINANCIAL_YEARS);
					companyDetail.FINANCIAL_YEARS && companyDetail.FINANCIAL_YEARS.map((financialYear) => {
						financialYearSelectedMap.add(`${companyDetail.COMPANY[0]}-_-${financialYear.year}`);
					})
				});	
				let html_companyDetailsArr = ``;
	
				//no companies from tally..
				if (companyDetailsArr.length == 0) {
					parentDivTable.innerHTML = `<p>No Companies Available</p>`;
				} else {
					for (let j = 0; j < companyDetailsArr.length; j++) {
						const {isPresentinDb,isVoucherPresent,name,email} = data[j];
						let instr = "";
						let internallabel = "";
						if (!isVoucherPresent) {
							instr = `<div id="tally-status" style="color:red;">No Vouchers</div>`;
							internallabel = ` <i class="fa fa-info-circle fa-2x checkbox-custom" style="color: red;cursor: pointer; margin-top:-4px;" aria-hidden="true" data-toggle="tooltip" data-placement="right" title="This organization have 0 vouchers.Kindly try again after adding atleast one voucher to sync"></i>`;
						} else if (!isPresentinDb) {
							instr = `<div id="tally-status" style="color:green; display:flex; justify-content:center;">Available</div>`;
							internallabel = `<label class="checkbox-label form-check-input">		
									<input type="checkbox" name="select-company" id="check${j}" onClick="window.selectCompany(${j})"/>
									<span class="checkbox-custom rectangular"></span>
								</label>`;
						} else {
							instr = `<div id="tally-status" style="color:red; display:flex; justify-content:center;">Synced</div>`;
							internallabel = `<i class="fa fa-info-circle fa-2x checkbox-custom" style="color: red;cursor: pointer; margin-top:-4px;" aria-hidden="true" data-toggle="tooltip" data-placement="right" title='This organization have already been synced by  ${name} registered with email ${email}.Kindly try again with different organization!'></i>
									<label class="checkbox-label form-check-input" style="display:none;">
									<input type="checkbox" name="select-company" disabled id="check${j}" onClick="window.selectCompany(${j})"/>
									<span class="checkbox-custom rectangular"></span>
								</label>`;
						}

						html_companyDetailsArr += `
					  		<div>
								<tr>
									<td class="companyListTd1">
										<h6 class="company-title">${companyDetailsArr[j].COMPANY[0]}</h6>
										<p class="gst-number">${companyDetailsArr[j].GST ? (companyDetailsArr[j].GST == 'null' ? (companyDetailsArr[j].COMPANYCODE ? companyDetailsArr[j].COMPANYCODE[0] : "") : companyDetailsArr[j].GST ) : "GST number not available"}</p>
										<p class="last-sync-date">${companyDetailsArr[j].COMPANYLASTVOUCHERDATE[0] && companyDetailsArr[j].COMPANYLASTVOUCHERDATE[0] == 'null' ? "" : companyDetailsArr[j].COMPANYLASTVOUCHERDATE[0]}</p>
									</td>
									<td class="companyListTd2">${instr}</td>
									<td class="companyListTd3" >
										<div class="form-check">
											${internallabel}
											<br><br>
											<p class="total-ledgers">${companyDetailsArr[j].NUMBEROFLEDGERS && companyDetailsArr[j].NUMBEROFLEDGERS =='null' ? "" : `${companyDetailsArr[j].NUMBEROFLEDGERS} Ledgers`}</p>
										</div>
									</td>
								</tr>
							</div>`;
					}
	
					companyDetailsArr.length > 0 ? (parentDivTable.innerHTML = `
				  		<table class="container-fluid table" id="loop-element">
						  	<tbody>${html_companyDetailsArr}</tbody>
				  		</table>`) :
						`<p>No new Companies to add</p>`;
				}
				$("#loading-container").css("display", "none");
			}
		})
	};

	const toggle = (source) => {
		const checkboxes = document.getElementsByName("select-company");
		for (let i = 0, n = checkboxes.length; i < n; i++) {
			if (!checkboxes[i].hasAttribute("disabled")) {
				checkboxes[i].checked = source.checked;
				let uniqueIdentiferForCompany =
					companyDetailsArr[i].COMPANYGUID[0] + "~" + companyDetailsArr[i].COMPANY[0];
				if (source.checked) {
					selectedCompanies.set(i, uniqueIdentiferForCompany); //key -> index , value -> uniqueIdentifier..
					companiesNameMap.set(uniqueIdentiferForCompany, companyDetailsArr[i].COMPANY[0]); // key -> uniqueIdentifier , value -> company name
					companyDetailsMap.set(
						uniqueIdentiferForCompany, // key -> uniqueIdentifier , value -> company books from..
						companyDetailsArr[i]
					);
				} else {
					selectedCompanies.delete(i);
					companiesNameMap.delete(uniqueIdentiferForCompany);
					companyDetailsMap.delete(uniqueIdentiferForCompany);
				}
			}
		}
	};
	const selectCompany = (index) => {
		let check = document.getElementById(`check${index}`);
		let uniqueIdentiferForCompany =
			companyDetailsArr[index].COMPANYGUID[0] + "~" + companyDetailsArr[index].COMPANY[0];

		if (check.checked) {
			//include company guid
			selectedCompanies.set(index, uniqueIdentiferForCompany);
			companiesNameMap.set(uniqueIdentiferForCompany, companyDetailsArr[index].COMPANY[0]);
			companyDetailsMap.set(
				uniqueIdentiferForCompany,
				companyDetailsArr[index]
			);
		} else {
			//exclude company unique identifier..
			selectedCompanies.delete(index);
			companiesNameMap.delete(uniqueIdentiferForCompany);
			companyDetailsMap.delete(uniqueIdentiferForCompany);
		}

	};
	const destroyPreviousAndInitiateNew = () => {
		if (process.env.syncType === "auto")
			ipcRenderer.send("start_subsequent_sync", true);
		if (process.env.syncType === "manual")
			ipcRenderer.send("stop_subsequent_sync", true);
	};
	const closeSuccessPopUp = () => {
		let successModal = $("#successModal");
		successModal.modal("hide");
		window.location.reload();
	};
	const syncCompanies = (uniqueIdentifier = '') => {
		ipcRenderer.send('getTallyLicenseDetails');
		ipcRenderer.on('getTallyLicenseDetails', (event, args) => {
			const { isEducationalMode } = args;			

			if (isEducationalMode) {
				$("#notification-container").append(
					userNotifications(
						"ERROR",
						`Your ${process.env.accountingSoftware == 'busy' ? 'busy' : 'tally'} is currently in Education Mode`
					)
				);
				return;
			}
			let selectedCompaniesDetails = [];

			if ((selectedCompanies.size > 0 || uniqueIdentifier) && navigator.onLine === true) {
				//convert map to array , call first sync ...
				if(selectedCompanies.size > 0){
					selectedCompanies.forEach(function (value) {
						const companyDetail = companyDetailsMap.get(value);
						//New object to push
						const fySelected = [];
						financialYearMap.get(`${companyDetail.COMPANY[0]}~${companyDetail.COMPANYCODE[0]}`).map((financialYear) => {
							if (financialYearSelectedMap.has(`${companyDetail.COMPANY[0]}-_-${financialYear.year}`)){
								fySelected.push(financialYear);
							}
						});
						const newObject = {...companyDetail, FINANCIAL_YEARS: fySelected}
						selectedCompaniesDetails.push(newObject);
						if(fySelected.length){
							fySelected.forEach((fy)=>{
								syncCompany(value, fy.year);
							});
						}
						else{
							syncCompany(value)
						}
					});
				}else{
					const companyDetail = companyDetailsMap.get(uniqueIdentifier);
					const fySelected = [];
						financialYearMap.get(`${companyDetail.COMPANY[0]}~${companyDetail.COMPANYCODE[0]}`).map((financialYear) => {
							if (financialYearSelectedMap.has(`${companyDetail.COMPANY[0]}-_-${financialYear.year}`)){
								fySelected.push(financialYear);
							}
						});
					const newObject = {...companyDetail, FINANCIAL_YEARS: fySelected}
					selectedCompaniesDetails.push(newObject);
					if(fySelected.length){
						fySelected.forEach((fy)=>{
							syncCompany(uniqueIdentifier, fy.year);
						});
					}
					else{
						syncCompany(uniqueIdentifier)
					}
				}

				const dataToSendToIpcMain = {
					companyDetailsArr:selectedCompaniesDetails
				};
				ipcRenderer.send("initiate_busy_sync", dataToSendToIpcMain);
				ipcRenderer.send("currentSyncingCompany", "");

				interval = setInterval(function () {
					ipcRenderer.send("isTallySyncDone", "");
				}, 3000);

				interval2 = setInterval(function () {
					ipcRenderer.send("currentSyncingCompany", "");
				}, 200);
			} else {
				$("#notification-container").append(
					userNotifications("WARN", "No Company is Selected !")
				);
				if (!navigator.onLine)
					$("#notification-container").append(
						userNotifications("ERROR", "You are Disconnected To Internet..")
					);
			}
		});
	};
	const renderSyncListItems = (tempArr) => {
		if(process.env.accountingSoftware != 'busy'){
			let listStatusDiv = document.getElementById("list_status");
			let str = ``;
			tempArr.map((obj, index) => {
				if (index === 0 && obj.stage === Number.MAX_SAFE_INTEGER) {
					str += `<div><i style="margin-top: 10%;color:red;" class="fa fa-times-circle-o" aria-hidden="true"></i>   <span style="font-size: small;">${obj.message}</span></div>`;
				} else if (index === 0)
					str += `<div><i style="margin-top: 10%;" class="fa fa-check-circle-o" aria-hidden="true"></i>   <span style="font-size: small;">${obj.message}</span></div>`;
				else
					str += `<div><i style="margin-top: 1%;" class="fa fa-check-circle-o" aria-hidden="true"></i>    <span style="font-size: small;">${obj.message}</span></div>`;
			});

			listStatusDiv.innerHTML = str;
		}
	};

	const syncCompany = (companyIdentifier, financialYear = '') => {
		let companyStage = [];
		let trackCompanyStage = new Set();

		ipcRenderer.on(`${companyIdentifier}${financialYear ? `-${financialYear}`: ''}~tallyFirstSync~status`, (event, args) => {
			if (args) {
				if (args.stage === -2) {
					companyStage = [];
					trackCompanyStage = new Set();

					trackCompanyStage.add(args.stage);
					companyStage.unshift(args);
				}

				if (args.stage === 12 && !trackCompanyStage.has(args.stage)) {
					trackCompanyStage.add(args.stage);
					companyStage.unshift(args);
				}

				if (
					args.stage === Number.MAX_SAFE_INTEGER &&
					!trackCompanyStage.has(args.stage)
				) {
					trackCompanyStage.add(args.stage);
					companyStage.unshift(args);
					renderSyncListItems(companyStage);
				}

				if (
					args.stage !== -2 &&
					args.stage !== 12 &&
					args.stage !== Number.MAX_SAFE_INTEGER &&
					!trackCompanyStage.has(args.stage)
				) {
					trackCompanyStage.add(args.stage);
					companyStage.unshift(args);
				}

				renderSyncListItems(companyStage);
			}
		});
	}

	const fetchFinancialYears = (companyIdentifier = '') => {
		if(selectedCompanies.size == 0 && !companyIdentifier){ 
			$('.error-alert').css({'display':'block'});
			setTimeout(()=>{ $('.error-alert').css({'display':'none'}) }, 4000)
			return;
		}
		else $('.error-alert').css({'display':'none'})

		let newSelectedCompany = []
		selectedCompanies.forEach(company => newSelectedCompany.push(company));
		if(companyIdentifier) newSelectedCompany = [companyIdentifier];

		const isCredentialDone = $('#credentialDone').val();
		if(isCredentialDone == 'false' && process.env.accountingSoftware == 'busy'){
			
			let companyListHtml = ``;
			newSelectedCompany.forEach(function (value) {
				let company = companyDetailsMap.get(value);
				let financialYearCheckbox = "";
				company.FINANCIAL_YEARS.map((financialYear) => {
					const financialYearIdentifier = `${company.COMPANY[0]}-_-${financialYear.year}`
					const financialYearSelector = `	
					<div style="margin: 7px 50px 0px 4px">
						<input type="checkbox" name="check${financialYearIdentifier}" id="${financialYearIdentifier}" onClick='window.selectFinancialYearToSync("${financialYearIdentifier}")' ${financialYearSelectedMap.has(financialYearIdentifier) ? "checked" : ""}/>
						<label for="check${financialYearIdentifier}" class="checkbox-custom rectangular">FY: ${financialYear.year}</label>
					</div>
					`
					financialYearCheckbox += financialYearSelector;
				})
				companyListHtml = companyListHtml + 
					`<div class="form-group" style="margin-bottom:20px">
						<h6 style="margin-left:-10px">${company.COMPANY[0]} :</h6>
						<div company="${value}" style="display:flex;flex-wrap: wrap;">
							${financialYearCheckbox}
						</div>
					</div>`;
			})

			if(companyIdentifier){
				companyListHtml = companyListHtml + `<input type="hidden" value="${companyIdentifier}" id="singleCompanyIdentifier">`;
			}

			$('#credCompanyList').html(companyListHtml);
			$('#credentialModal').modal("show");
		}else{
			syncCompanies(companyIdentifier);
		}
	}

	const selectFinancialYearToSync = (financialYearIdentifier) => {
		let check = document.getElementById(`${financialYearIdentifier}`);

		if (!check.checked) {
			financialYearSelectedMap.delete(financialYearIdentifier);
		} else {
			financialYearSelectedMap.add(financialYearIdentifier);
		}

	}
	/** ------------------------------ **/

	/** IPC Renderer Requests to IPC Main **/

	ipcRenderer.send("getAppPath", "");

	/** ------------------------------- **/

	/** IPC Renderer Response Listeners **/

	ipcRenderer.on("logoutMessage", (event, args) => {
		if (args && args.message) {
			$("#notification-container").append(
				userNotifications("ERROR", args.message)
			);
		}
	});

	ipcRenderer.on("getAppPath", () => {
		loadCompanies();
	});


	ipcRenderer.on("reloadAddCompanyPage", (event, args) => {
		if (args.reload) {
			$("#syncingModal").removeClass("in");
			$(".modal-backdrop").remove();
			$("#syncingModal").hide();
			$("#notification-container").append(
				userNotifications(
					"ERROR",
					args.err === "jwt malformed" ?
					"You are not authenticated to sync companies" :
					"Cannot Contact CredFlow Server .."
				)
			);
		}
	});

	ipcRenderer.on("start_subsequent_sync", (event, args) => {
		if (!args.started) {
			ipcRenderer.send('sendLogs', {
				message: `Subsequent Sync Did not start after first sync..`
			})
			//notify the user to contact CredFlow..
		}

	});

	ipcRenderer.on("initiate_busy_sync_response", (event, args) => {
		//open popup here and display message in //args.message
		$("#syncingModal").modal({
			show: true,
			backdrop: "static",
			keyboard: false,
		});

		document.getElementById("datafromSyncResponse").innerText = args.message;
	});
	ipcRenderer.on("tallySyncDone", (event, args) => {
		if (args) {
			if (interval) clearInterval(interval);
			if (interval2) clearInterval(interval2);

			//close loading modal and show success modal

			$("#syncingModal").modal("hide");
			$("#credentialDone").modal("hide")
			$("#successModal").modal({
				show: true,
				backdrop: "static",
				keyboard: false,
			});
			destroyPreviousAndInitiateNew();
			ipcRenderer.send("isAnyCompanyNotSynced", "");
		}
	});

	//str,total..
	ipcRenderer.on("isAnyCompanyNotSynced", (event, args) => {
		if (args.str) {
			//because every time last character will be "~"
			args.str = args.str.substring(0, args.str.length - 1);
			args.str = args.str.split("^");
		}
		if (args.str !== undefined && args.str.length > 0) {
			let st = ``;
			args.str.forEach((val) => {
				st += `<div class="text-center"><p style="font-size: 0.8rem;color:red;">${companiesNameMap.get(
          val
        )}</p></div>`;
			});

			if (args.str.length === args.total.length) {
				let successText = $("#successText");
				let syncingCompletionStatusDiv = $("#syncingCompletionStatus");
				successText.text("ERROR!").css("color", "red");
				syncingCompletionStatusDiv.html(`
					Syncing Aborted !! There was some error while syncing.
					<br>Please try the following -
					<ul>
						${process.env.accountingSoftware == 'busy' ? `<li>Check Credentials & Path </li>` : "" } 
						<li>Restart ${process.env.accountingSoftware == 'busy' ? 'Busy' : 'Tally'}, Check Internet Connection</li>
						<li>Restart Application and then Resync</li>
					</ul>
					If you are facing this issue again contact Support!
				`);
				$("#syncingCompletionStatus").css({"text-align":"left", "transform": "translate(10%, 10px)"});
			}

			if (args.str.length < args.total.length && args.str.length !== 0) {
				st =
					`<p class="text-center" style="font-size: 0.85rem;">Companies below are not synced:</p>` +
					st;
				let successText = $("#successText");
				let syncingCompletionStatusDiv = $("#syncingCompletionStatus");
				successText.text("SUCCESS!").css("color", "black");
				syncingCompletionStatusDiv.text(
					"Syncing Completed. All subsequent changes will be updated automatically"
				);
				let showErrorCompaniesDiv = $("#showErrorCompanies");
				showErrorCompaniesDiv.html(st); //append is not good approach..
				showErrorCompaniesDiv.css("display", "block");
			}

			if (args.str.length === 0) {
				$("#showErrorCompanies").css("display", "none");
				let successText = $("#successText");
				let syncingCompletionStatusDiv = $("#syncingCompletionStatus");
				successText.text("SUCCESS!").css("color", "black");
				syncingCompletionStatusDiv.text(
					"Syncing Completed. All subsequent changes will be updated automatically"
				);
			}
		}

		if (!args.str) {
			$("#showErrorCompanies").css("display", "none");
		}
	});

	ipcRenderer.on("currentSyncingCompany", (event, args) => {
		if (args) {
			if(args.name && args.financialYear){
				document.getElementById("company-name").innerText = `${companiesNameMap.get(args.name)}-[${args.financialYear}] is Syncing...`;
			}
			else{
				document.getElementById("company-name").innerText = 'Finishing sync...';
			}
			if(process.env.accountingSoftware == 'busy'){
				$('#syncCompanyProgressBar').css({width: `${args.progressPercentage}%`})
				$('#syncCompanyProgressBar').text(`${args.progressPercentage}%`)
			}
			currentCompany = args.name;
			ipcRenderer.send(`${currentCompany}~tallyFirstSync~status`, "");
		}
	});
	/** ------------------------------- **/


	$('#firstSyncCompanies').on('click',()=>{
		fetchFinancialYears();
	});


	$('#updateCredCompanyList').on('click',(e)=>{
		let validationDone = true;
		if(validationDone){
			const singleCompanyIdentifier = $('#singleCompanyIdentifier').val() ? $('#singleCompanyIdentifier').val() : "";
			syncCompanies(singleCompanyIdentifier);
		}
	})

	$('#customCompanyCodeBtn').on('click', (e)=>{
		let companyCode = $('#customCompanyCodeInput').val();
		if(companyCode){
			const guid = 'C27720B7458E40EA813D90102C1745C2';
			const uniqueIdentiferForCompany = `${guid}~${companyCode}`;
			if(!companiesNameMap.has(uniqueIdentiferForCompany)) companiesNameMap.set(uniqueIdentiferForCompany, companyCode);
			
			if(!companyDetailsMap.has(uniqueIdentiferForCompany)){
				companyDetailsMap.set(
					uniqueIdentiferForCompany,
					{
						COMPANYCODE: [companyCode],
						COMPANY: [companyCode],
						COMPANYFORMALNAME: [companyCode],
						COMPANYGUID: [guid],
						GST: ["null"],
						NUMBEROFLEDGERS: ["null"],
						COMPANYLASTVOUCHERDATE: ["null"],
						CMPVCHALTERID: ["null"],
						BOOKSFROM:["1-Apr-12"]
					}
				);
			}
			fetchFinancialYears(uniqueIdentiferForCompany);
		}
	})


	function viewPassword(mid){
		const type = $(`#${mid}-password`).attr('type');
		if(type == 'password'){
			$(`#${mid}-password`).attr('type','text');
			$(`#${mid}-icon`).html(`<i class="fa fa-eye-slash"></i>`)
		}
		else{
			$(`#${mid}-password`).attr('type','password');
			$(`#${mid}-icon`).html(`<i class="fa fa-eye"></i>`)
		}
	}


	/** ---------------------CODE HERE----------------------------- **/
	//expose functions to window , to access in html
	window.toggle = toggle;
	window.selectCompany = selectCompany;
	window.syncCompanies = syncCompanies;
	window.closeSuccessPopUp = closeSuccessPopUp;
	window.viewPassword = viewPassword;
	window.selectFinancialYearToSync = selectFinancialYearToSync;

	/** ---------------------------------------------------------------***/
});