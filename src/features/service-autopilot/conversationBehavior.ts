export function canPerformFollowupAction(exchanges:readonly {run?:{status:string}}[]):boolean {
 return exchanges.some(exchange=>exchange.run?.status==='completed');
}
export function nextConversationPrompt(language?:string):string {
 if(language==='Marathi'||language==='Marathi-English')return 'आता तुम्हाला पुढे काय करायचे आहे?';
 if(language==='Hindi')return 'अब आप आगे क्या करना चाहेंगे?';
 if(language==='Hinglish')return 'Ab aap aage kya karna chahenge?';
 return 'What would you like to do next?';
}
