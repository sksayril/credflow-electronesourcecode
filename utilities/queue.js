class Queue {
    constructor(){
        this.items = [];
    }

    enqueue(element){
        this.items.push(element);
    }

    dequeue()
    {
        if(this.isEmpty())
            return null;

        return this.items.shift();
    }

    peek()
    {
        if(this.isEmpty())
            return null;

        return this.items[0];
    }

    isEmpty(){
        return this.items.length === 0;
    }

    size(){
        return this.items.length;
    }

    addAtFront(element)
    {
        this.items.unshift(element);
    }

    clearQueue()
    {
        this.items = [];
    }

}

module.exports = Queue;