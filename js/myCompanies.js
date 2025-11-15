document.addEventListener("DOMContentLoaded", () => {
	/***
	 *
	 *  CODE START ...
	 *
	 * **/
	let indexToCompanyMap = new Map();
	let selectedCompanies = new Set();
	let manualSyncStatusTracker;

	$("#loading-container").css("display", "block");


	// ipcRenderer.on("updateEnv", (event, args) => {
    //     for(let key in args){
    //         process.env[key] = args[key];
    //     }

	// 	if (process.env.syncType === "auto")$('#manual-sync-button').attr('disabled','disabled').css({'cursor':"not-allowed"});
    // });


	ipcRenderer.on("logoutMessage", (event, args) => {
		if (args && args.message) {
			$("#notification-container").append(
				userNotifications("ERROR", args.message)
			);
		}
	});

	ipcRenderer.on("manual_sync_status", (event, args) => {
		if (args.isSyncDone) {
			clearInterval(manualSyncStatusTracker);
			let syncOrgModalDialog = document.getElementById("syncOrgModalDialog");
			let syncOrgModalContent = document.getElementById("syncOrgModalContent");
			let syncModalBody = document.getElementById("syncOrgModalBody");
			if (args.errorInManualSync) {
				let str = `<p style="font-size: 1.2rem;color:red;font-weight: bold;">Syncing Error!</p><br>`;
				if (args.companiesDone.length > 0) {
					str += `<p style="font-size: 1rem;color:darkgreen;font-weight: bold;">Companies Will be Synced At Server</p>`;
					let t = ``;
					args.companiesDone.forEach((ele) => {
						t += `<li>${ele.name}</li>`;
					});
					if (t) {
						str += `<ul style="text-align: left;margin-bottom: 0;font-size: 0.8rem;">${t}</ul>`;
					}
				}
				syncModalBody.innerHTML = str;
				syncOrgModalDialog.style.top = "10%";
				syncOrgModalContent.style.height = "500px";
			} else {
				let str = ``;
				if (args.companiesDone.length > 0) {
					str += `<p style="font-size: 1rem;color:darkgreen;font-weight: bold;">Companies Will be Synced At Server</p>`;
					let t = ``;
					args.companiesDone.forEach((ele) => {
						t += `<li><b>${ele.name}</b></li>`;
					});
					if (t) {
						str += `<ul style="text-align: left;margin-bottom: 0;font-size: 0.8rem;">${t}</ul>`;
					}
				}

				if (args.companiesNotDone.length > 0) {
					if (str) str += `<br>`;
					str += `<p style="font-size: 1rem;color:red;font-weight: bold;">Companies Not Synced</p>`;
					let t = ``;
					args.companiesNotDone.forEach((ele) => {
						t += `<li><b>${ele.name}</b> -> ${ele.message}</li>`;
					});
					if (t) {
						str += `<ul style="text-align: left;margin-bottom: 0;font-size: 0.8rem;">${t}</ul>`;
					}
				}
				syncModalBody.innerHTML = str;
				syncOrgModalDialog.style.top = "10%";
				syncOrgModalContent.style.height = "500px";
			}

			// loading in 10 seconds..
			setTimeout((window) => window.location.reload(), 10000, window);
		} else {
			let currentSyncingCompany = document.getElementById(
				"currentSyncingCompany"
			);
			currentSyncingCompany.innerHTML = `${args.currentCompany} is syncing`;
			if(process.env.accountingSoftware == 'busy'){
				$('#syncCompanyProgressBar').css({width: `${args.progressPercentage}%`})
				$('#syncCompanyProgressBar').text(`${args.progressPercentage}%`)
			}
		}
	});

	async function loadCompanies() {
		ipcRenderer.send('listAllCompanies')
		ipcRenderer.on('listAllCompanies', (event, values) => {
			const { error, data } = values;
			if (error) {
				if (error.code === "ECONNREFUSED")
					$("#notification-container").append(
						userNotifications("ERROR", "Cannot Contact CredFlow Server")
					);
				else
					$("#notification-container").append(
						userNotifications("ERROR", error.response.data)
					);
				$("#loading-container").css("display", "none");
				$("#loop-element tbody").append($("<p>No Synced Companies</p>"));
			} else {
				const {guidSet,results} = data;

				$("#loading-container").css("display", "none");
				let parentDivTable = document.getElementById("list-renderer");
				let companyHtml = ``;
				let index = 0;
				for (let result of results) {
					const {
						orgName,
						gstNo,
						lastTallySync,
						orgId,
						altVchId,
						altMstId,
						createdDate,
						tallyGuid,
						tallyGuidName,
						erp,
						isConnectedToTally,
						username,
						password,
						companyCode,
						financialYear,
						databaseType
					} = result;

					const name = orgName;
					const id = orgId;
					indexToCompanyMap.set(index, {
						id,
						orgId,
						tallyGuid,
						tallyGuidName,
						name,
						altVchId,
						altMstId,
						createdDate,
						lastTallySync,
						erp: erp || 'tally',
						username: username || "",
						password: password || "",
						companyCode: companyCode || "",
						financialYear,
						databaseType
					});

					let instr = "";
					if (isConnectedToTally !== -1)
						instr = `<div id="tally-status" style="color:green; display:flex; justify-content:right;">Connected</div>`;
					else
						instr = `<div id="tally-status" style="color:red;display:flex; justify-content:right;">Disconnected</div>`;

					companyHtml += `
								<tr>
									<td class="companyListTd1">
										<h6 class="company-title">${name}</h6>
										<div class="gst-number">
											<div style="width:180px"> ${gstNo || "GST number not available"}</div>
											<div style="padding-left:10px">${companyCode ? companyCode : ""}</div>
										</div>
										<p class="last-sync-date"><small><i class="fa fa-refresh" aria-hidden="true"></i> ${moment(parseInt(lastTallySync)).format("LLLL")}</small></p>
										${name === "Demo Data" ? `<small>This Demo Company will be removed when you sync your company for the first time</small>` : ``}
									</td>
									<td class="companyListTd2">${instr}
									<td class="companyListTd3">
										<div class="form-check">
											<label class="checkbox-label form-check-input">
												<input type="checkbox" ${isConnectedToTally !== -1 ? "" : 'disabled display="none"' } name="select-company" id="check${index}" onChange="window.selectCompany(${index})"/>
												<span class="checkbox-custom rectangular"></span>
											</label>
											<br><br>
											${ name !== "Demo Data" ? `<i class="fa fa-trash-o fa-2x" aria-hidden="true" onclick="window.showDeletePopUp(${index},true)" style="cursor: pointer;color:red;"></i>` : `` }
											
                                        </div>
                                    </td>
                                </tr>`;
					index++;
				}
				if (companyHtml) {
					parentDivTable.innerHTML = `
                      <table class="table" id="loop-element">
                              <tbody style="border:none;">
                                  ${companyHtml}
                              </tbody>
                      </table>
                  `;
				} else {
					parentDivTable.innerHTML = `<p>No Synced Companies</p>`;
				}
			}

		})
	}

	const toggle = (source) => {
		let checkboxes = document.getElementsByName("select-company");
		for (let i = 0, n = checkboxes.length; i < n; i++) {
			if (!checkboxes[i].hasAttribute("disabled")) {
				checkboxes[i].checked = source.checked;
				if (source.checked) {
					selectedCompanies.add(i);
				} else {
					selectedCompanies.delete(i);
				}
			}
		}
	};

	const syncSelectedCompanies = () => {
		// here i got all the selected companies...

		ipcRenderer.send('getTallyLicenseDetails');
		ipcRenderer.on('getTallyLicenseDetails', (event, args) => {
			const {error, isEducationalMode} = args;

			if (error) {
				//no companies found and show some error in popup
				$("#load").css("display", "none");
				$("#notification-container").append(
					userNotifications(
						"ERROR",
						`Either your ${process.env.accountingSoftware == 'busy' ? 'Busy' : 'Tally'} is not connected or internet is disconnected`
					)
				);
				let syncModalBody = document.getElementById("syncOrgModalBody");
				syncModalBody.innerHTML = `<p><b>Sync Failed</b></p>
                             <p>retry after some time</p>
                             <p id="currentSyncingCompany"></p>
                             `;
				// parentDivTable.innerHTML = `<p>Unable To Fetch Companies</p>`;
			} else {

				if (isEducationalMode) {
					$("#notification-container").append(
						userNotifications(
							"ERROR",
							`Your ${process.env.accountingSoftware == 'busy' ? 'Busy' : 'Tally'} is currently in Educational Mode`
						)
					);
					return;
				}

				let syncModalBody = document.getElementById("syncOrgModalBody");
				syncModalBody.innerHTML = `<p><b>Starting Sync (Can take upto 10 - 20 mins depending on data)</b></p>
                            <p id="currentSyncingCompany"></p>
                            <div class="progress">
                              <div class="progress-bar progress-bar-striped progress-bar-animated active" id="syncCompanyProgressBar" role="progressbar" style="width: ${process.env.accountingSoftware == 'busy' ? `0%` : `100%`}" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100"></div>
                            </div>`;
				let syncModal = $("#syncOrgModal");
				if (selectedCompanies.size === 0) {
					$("#notification-container").append(
						userNotifications("WARN", "Select Companies first")
					);
					return;
				}

				ipcRenderer.send("reset_manual_sync_variables", true);

				let arrObject = [];

				selectedCompanies.forEach((companyIndex) => {
					let company = indexToCompanyMap.get(companyIndex);
					arrObject.push(company);
				});

				ipcRenderer.send("start_manual_sync", {
					selectedCompanies: arrObject
				});

				syncModal.modal({
					backdrop: "static",
					keyboard: false,
					show: true,
				});

				manualSyncStatusTracker = setInterval(
					(ipcRenderer) => ipcRenderer.send("manual_sync_status"),
					1000,
					ipcRenderer
				);
			}
		})
	};

	const selectCompany = (index) => {
		let check = document.getElementById(`check${index}`);
		if (check.checked) {
			selectedCompanies.add(index);
		} else {
			selectedCompanies.delete(index);
		}
	};

	const showDeletePopUp = (btnIndex, flag) => {
		if (flag) {
			const company = indexToCompanyMap.get(btnIndex);
			$('#deleteOrgModalBodyConfirm').html(`
				<h6>Do you want to Delete this company ?</h6>
				<h5>${company.name}</h5>
				<div style="margin-top:60px;margin-bottom:20px">
					<button style="font-size: 14px;background-color:rgb(223 30 30) !important;color:white;border-radius: 6px;padding: 5px 32px;border:none;margin-right:7px" onclick="window.openDeleteOrgModal(${btnIndex})">Yes</button>
					<button onclick="window.showDeletePopUp(${btnIndex},false)" style="font-size: 14px;background-color: rgb(120 121 122);color:white;border: none;padding:5px 32px;border-radius:6px">No</button>
				</div>`
			);

			$('#deleteOrgModalConfirm').modal('show');

		}else{
			$('#deleteOrgModalConfirm').modal('hide');
		}
	};

	const openDeleteOrgModal = (index) => {
		$('#deleteOrgModalConfirm').modal('hide');
		let companyObject = indexToCompanyMap.get(index);
		let companyName = companyObject.name;
		indexToCompanyMap.forEach((value, key) => {
			showDeletePopUp(key, false);
		});
		let modalBody = document.getElementById("deleteOrgModalBody");
		modalBody.innerHTML = `<p><b>Deleting ${companyName}</b></p>
                          <div class="progress">
                              <div class="progress-bar progress-bar-striped progress-bar-animated" role="progressbar" aria-valuenow="100" aria-valuemin="0" aria-valuemax="100" style="width: 100%"></div>
                          </div>`;
		$("#deleteOrgModal").modal({
			backdrop: "static",
			keyboard: false,
			show: true,
		});

		ipcRenderer.send('deleteCompany', companyObject);
		ipcRenderer.on('deleteCompany', (event, args) => {
			const { error } = args;
			if (error) {
				modalBody.innerHTML = `<p style="color:darkred;"><b>${error.message}</b></p><i class="fa fa-times-circle-o fa-3x" style="color:darkred;" aria-hidden="true"></i>`;
				setTimeout(() => window.location.reload(), 2000, window);
			} else {
				modalBody.innerHTML = `<p style="color:darkgreen;"><b>Successfully Deleted</b></p><i class="fa fa-check-circle-o fa-3x" style="color: darkgreen;" aria-hidden="true"></i>`;
				if (process.env.syncType === 'auto')
					ipcRenderer.send("start_subsequent_sync", true);
				setTimeout(() => window.location.reload(), 2000, window);
			}

		});
	};


	const showCredUpdateModal = (index) => {
		const company = indexToCompanyMap.get(index);

		$('#companyCredName').html(`${company.name}`);
		$('#companyCredNameInput').val(index)
		if(company && company.username){
			$('#busy-username').val(company.username);
			$('#busy-password').val(company.password);
		}
		else{
			$('#busy-username').val("");
			$('#busy-password').val("");
		}
		$('#credentialModal').modal('show');
	}

	$('#updateCredCompany').on('click',()=>{
		const index = $('#companyCredNameInput').val();

		const company = index!="" && indexToCompanyMap.get(Number(index));
		if(company && index){
			company.username = $('#busy-username').val();
			company.password = $('#busy-password').val();
			company.companyIdentifier = company.tallyGuidName;

			ipcRenderer.send('companyCredUpdate', company);
			ipcRenderer.on('companyCredUpdate', (event, args) => {
				$('#credentialModal').modal('hide');
			})
		}else{
			console.log(index, company)
		}
	})
	// Expose functions to window...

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

	window.toggle = toggle;
	window.showDeletePopUp = showDeletePopUp;
	window.openDeleteOrgModal = openDeleteOrgModal;
	window.selectCompany = selectCompany;
	window.syncSelectedCompanies = syncSelectedCompanies;
	window.showCredUpdateModal = showCredUpdateModal;
	window.viewPassword = viewPassword;

	ipcRenderer.send("updateEnv");
	loadCompanies();

});