// Each mounted screen owns a gate. Starting a new read invalidates earlier results.
export class RequestGate {
 private generation=0;
 begin(){const generation=++this.generation;return()=>generation===this.generation;}
}
