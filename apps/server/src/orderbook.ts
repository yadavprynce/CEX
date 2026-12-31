//either we can create this as object or class 
interface Fill {
    buyer: string,
    seller: string,
    price: number,
    qty: number
}

type OrderRespose = {
    status: "filled" | "partially_filled" | "cancelled" | "open",
    filledQty: number,
    fills: Fill[],
    remainingQty: number,
    cancelledQty: number,
    message: string
}


export class Orderbook {
    private symbol: string;
    private orderbook: {
        asks: Map<number, {
            orders: { userId: string, qty: number, filled: number, orderId: number }[],
            totalAvailable: number
        }>,
        bids: Map<number, {
            orders: { userId: string, qty: number, filled: number, orderId: number }[],
            totalAvailable: number
        }>
    };

    constructor(symbol: string) {
        this.symbol = symbol;
        this.orderbook = {
            asks: new Map(),
            bids: new Map()
        }
    }

    addorder(userId: string, side: "bid" | "ask", price: number, qty: number, type: "market" | "limit"): OrderRespose {

        if (type === "limit") {
            let fills: Fill[] = [];
            if (side === "bid") {
                const askPrices = [...this.orderbook.asks.keys()].sort((a, b) => a - b);

                let originalUserLeftQty = qty;
                for (let i = 0; i < askPrices.length; i++) {
                    if (price >= askPrices[i]!) {
                        const bucketPrice = askPrices[i] as number;

                        const individualOrders = this.orderbook.asks.get(bucketPrice)!;

                        for (let j = 0; j < individualOrders!.orders.length; j++) {
                            const sellerOrder = individualOrders?.orders[j]!;
                            let leftSellerQty = sellerOrder.qty - sellerOrder?.filled;
                            if (leftSellerQty >= originalUserLeftQty) {
                                sellerOrder.filled += originalUserLeftQty;
                                fills.push({
                                    buyer: userId,
                                    seller: sellerOrder.userId,
                                    qty: originalUserLeftQty,
                                    price: bucketPrice
                                });

                                if (sellerOrder.qty === sellerOrder.filled) {
                                    individualOrders.orders = individualOrders.orders.filter(x => x.orderId !== sellerOrder.orderId);
                                };

                                individualOrders.totalAvailable -= originalUserLeftQty;
                                originalUserLeftQty = 0;

                                if (individualOrders.orders.length === 0) {
                                    this.orderbook.asks.delete(bucketPrice);
                                }

                                return {
                                    status: "filled",
                                    fills: fills,
                                    filledQty: qty,
                                    remainingQty: 0,
                                    cancelledQty: 0,
                                    message: "Order Executed Successfully"

                                };
                            } else {
                                sellerOrder.filled += leftSellerQty;
                                originalUserLeftQty -= leftSellerQty;

                                fills.push({
                                    buyer: userId,
                                    seller: sellerOrder.userId,
                                    qty: leftSellerQty,
                                    price: bucketPrice
                                })

                                individualOrders.orders = individualOrders.orders.filter(
                                    x => x.orderId !== sellerOrder.orderId
                                );

                                individualOrders.totalAvailable -= leftSellerQty;

                                j--; //bcznow we will have the modified array and on the next iteration it will skip one element since we removed one here 
                            }
                        }

                        if (originalUserLeftQty == 0) break;

                        if (individualOrders.orders.length === 0) {
                            this.orderbook.asks.delete(bucketPrice);
                        }

                    } else break;
                }

                //adding remaining qty back to the bids array
                //two things , if price lvl already exists push it there , if not then create the price lvl and add the remaining qty to total qty available at the lvl

                let status: OrderRespose["status"] = "partially_filled";
                if (originalUserLeftQty === qty) {
                    status = "open";
                }
                if (originalUserLeftQty > 0) {
                    const existingPriceLvl = this.orderbook.bids.get(price);

                    if (!existingPriceLvl) {
                        this.orderbook.bids.set(price, {
                            orders: [{
                                userId: userId,
                                filled: qty - originalUserLeftQty,
                                qty: qty,
                                orderId: Math.random()
                            }],
                            totalAvailable: originalUserLeftQty
                        })

                        return {
                            status: status,
                            fills: fills,
                            filledQty: qty - originalUserLeftQty,
                            remainingQty: originalUserLeftQty,
                            cancelledQty: 0,
                            message: status === "open" ? "Oder Placed Successfully" : "Order Partially filled "
                        }
                    } else {
                        existingPriceLvl.orders.push({
                            userId: userId,
                            filled: qty - originalUserLeftQty,
                            qty: qty,
                            orderId: Math.random()
                        });

                        existingPriceLvl.totalAvailable += originalUserLeftQty;

                        return {
                            status: status,
                            fills: fills,
                            filledQty: qty - originalUserLeftQty,
                            remainingQty: originalUserLeftQty,
                            cancelledQty: 0,
                            message: status === "open" ? "Oder Placed Successfully" : "Order Partially filled "
                        }
                    }
                }
            }

            if (side === "ask") {
                let fills: Fill[] = [];

                let availableQtyToGetFilled = qty;
                const bidPrices = [...this.orderbook.bids.keys()].sort((a, b) => (b - a));

                for (let i = 0; i < bidPrices.length; i++) {
                    const bucketPrice = bidPrices[i]!; //silencing bcz this is coming from the array
                    if (bucketPrice < price) break;
                        const allBuyOrderAtThisPrice = this.orderbook.bids.get(bucketPrice)!; //silencing bcz i know that if the bucketPrice exists , there will be orders bcz we are deleteing buckets i fno orders are there
                        
                        for (let j = 0; j < allBuyOrderAtThisPrice.orders.length; j++) {
                            const currentBuyOrder = allBuyOrderAtThisPrice.orders[j]!; //this woun't be undefined as well cuz it's an object in the array

                            let availableBuyerQty = currentBuyOrder.qty - currentBuyOrder.filled;

                            if (availableBuyerQty >= availableQtyToGetFilled) {
                                //match the full order of seller and return status filled and chnage the totalAvailable quantity

                                fills.push({
                                    buyer: currentBuyOrder.userId,
                                    seller: userId,
                                    price: bucketPrice,
                                    qty: availableQtyToGetFilled
                                })

                                allBuyOrderAtThisPrice.totalAvailable -= availableQtyToGetFilled;
                                currentBuyOrder.filled += availableQtyToGetFilled;
                                availableQtyToGetFilled = 0;

                                if(currentBuyOrder.filled === currentBuyOrder.qty){
                                    allBuyOrderAtThisPrice.orders = allBuyOrderAtThisPrice.orders.filter(x => x.orderId !== currentBuyOrder.orderId);
                                }

                                if(allBuyOrderAtThisPrice.orders.length === 0){
                                    this.orderbook.bids.delete(bucketPrice);
                                }

                                return {
                                    status : "filled",
                                    fills,
                                    filledQty : qty ,
                                    remainingQty : 0,
                                    cancelledQty : 0,
                                    message : "Order filled"
                                }


                            } else {
                                //means now we dont have enough buy qty in this particular order , so we will buy the availabe and remove the buyer from orderboook 
                                fills.push({
                                    buyer: currentBuyOrder.userId,
                                    seller: userId,
                                    price: bucketPrice,
                                    qty: availableBuyerQty
                                })

                                availableQtyToGetFilled -= availableBuyerQty;
                                allBuyOrderAtThisPrice.totalAvailable -= availableBuyerQty;

                                allBuyOrderAtThisPrice.orders = allBuyOrderAtThisPrice.orders.filter(x => x.orderId !== currentBuyOrder.orderId);
                                j--;

                            }

                            if (allBuyOrderAtThisPrice.totalAvailable === 0) {
                                this.orderbook.bids.delete(bucketPrice);
                            }
                        }
                    }

                        //remaining qty , add it to the total at that pricelvl and also push to the orderbook and return the status
                        const existingPriceLvl = this.orderbook.asks.get(price);
                        let status: OrderRespose["status"] = "partially_filled";

                        if (availableQtyToGetFilled === qty) {
                            status = "open";
                        }

                        if (!existingPriceLvl) {
                            this.orderbook.asks.set(price, {
                                orders: [{
                                    userId,
                                    qty,
                                    filled: qty - availableQtyToGetFilled,
                                    orderId: Math.random()
                                }],
                                totalAvailable: availableQtyToGetFilled
                            })

                            return {
                                status: status,
                                fills,
                                filledQty:qty - availableQtyToGetFilled,
                                remainingQty: availableQtyToGetFilled ,
                                cancelledQty: 0,
                                message: "The order is open and will be executed once the appropriate orders are available to match against"
                            }
                        } else {
                            existingPriceLvl.orders.push({
                                userId,
                                qty,
                                filled: qty - availableQtyToGetFilled,
                                orderId: Math.random()
                            });

                            existingPriceLvl.totalAvailable += availableQtyToGetFilled;

                            return {
                                status: status,
                                fills,
                                filledQty: qty - availableQtyToGetFilled,
                                remainingQty: availableQtyToGetFilled,
                                cancelledQty: 0,
                                message: "The has been executed partially and rest will be executed once the appropriate orders are available"
                            }
                        }
                    
            };
        }
        if (type === "market") {
            let fills: Fill[] = [];

            if (side == "bid") {

                const askPrices = [...this.orderbook.asks.keys()].sort((a, b) => (a - b));

                if (askPrices.length === 0) {
                    return {
                        status: "cancelled",
                        fills: fills,
                        filledQty: 0,
                        remainingQty: 0,
                        cancelledQty: qty,
                        message: " No seller available to sell at this price"
                    }
                }

                let totalQtyLeftToFill = qty;

                for (let i = 0; i < askPrices.length; i++) {
                    const bucketPrice = askPrices[i]!; //silencing ts bcz i know this cant be undefined
                    if (bucketPrice > price) break;
                    
                    const individualAskOrders = this.orderbook.asks.get(bucketPrice)!;

                    for (let j = 0; j < individualAskOrders?.orders.length; j++) {
                        const currentSellOrder = individualAskOrders.orders[j]!;

                        if (currentSellOrder.qty - currentSellOrder.filled >= totalQtyLeftToFill) {
                            fills.push({
                                buyer: userId,
                                seller: currentSellOrder.userId,
                                qty: totalQtyLeftToFill,
                                price: bucketPrice
                            });

                            currentSellOrder.filled += totalQtyLeftToFill;
                            individualAskOrders.totalAvailable -= totalQtyLeftToFill;
                            totalQtyLeftToFill = 0;


                            //removing the seller if his orders are filled completely
                            if (currentSellOrder.qty === currentSellOrder.filled) {
                                individualAskOrders.orders = individualAskOrders.orders.filter(x => x.orderId !== currentSellOrder.orderId);
                            }

                            //deleting if the bucketPrices has no orders

                            if(individualAskOrders.orders.length === 0){
                                this.orderbook.asks.delete(bucketPrice);

                            }

                            return {
                                status: "filled",
                                fills: fills,
                                filledQty: qty - totalQtyLeftToFill,
                                remainingQty: 0,
                                cancelledQty: 0,
                                message: "Order Executed sucessfully"
                            };

                        } else {
                            fills.push({
                                buyer: userId,
                                seller: currentSellOrder.userId,
                                qty: currentSellOrder.qty - currentSellOrder.filled,
                                price: bucketPrice
                            })

                            individualAskOrders.totalAvailable -= currentSellOrder.qty - currentSellOrder.filled; //updated the total availableQTy at a priceBucket
                            totalQtyLeftToFill -= currentSellOrder.qty - currentSellOrder.filled;
                            currentSellOrder.filled += currentSellOrder.qty - currentSellOrder.filled;

                            individualAskOrders.orders = individualAskOrders.orders.filter(x => x.orderId !== currentSellOrder.orderId);

                            j--; //doing it bcz when we remove this seller it will skip one elment eg: [A , B , C] , we removed A and now index is 1 , since our array now is [B , C ]and C is at index 1 so this way B gets skipped
                        }
                    }


                    if (individualAskOrders.orders.length === 0) {
                        this.orderbook.asks.delete(bucketPrice);
                    }

                }

                if (totalQtyLeftToFill !== 0) {
                    return {
                        status: "partially_filled",
                        fills,
                        filledQty: qty - totalQtyLeftToFill,
                        cancelledQty: totalQtyLeftToFill,
                        remainingQty: 0,
                        message: `Only ${qty - totalQtyLeftToFill} quantity could get filled , rest is cancelled`,
                    }
                }

            }

            if (side == "ask") {
                const bidPrices = [...this.orderbook.bids.keys()].sort((a, b) => (b - a));
                let availableQtyToGetFilled = qty;

                if (bidPrices.length === 0) {
                    return {
                        status: "cancelled",
                        fills,
                        filledQty: 0,
                        remainingQty: 0,
                        cancelledQty: qty,
                        message: "No orders available to match"
                    }
                }

                for (let i = 0; i < bidPrices.length; i++) {
                    const bucketPrice = bidPrices[i]!;

                    const allBuyOrderAtThisPrice = this.orderbook.bids.get(bucketPrice)!;

                    for (let j = 0; j < allBuyOrderAtThisPrice.orders.length; j++) {
                        const currentBuyOrder = allBuyOrderAtThisPrice.orders[j]!; //this wouldnt be undefined bcz it's a part of array already

                        let availableBuyerQty = currentBuyOrder.qty - currentBuyOrder.filled;

                        if (availableBuyerQty >= availableQtyToGetFilled) {
                            fills.push({
                                buyer: currentBuyOrder.userId,
                                seller: userId,
                                qty: availableQtyToGetFilled,
                                price: bucketPrice
                            })

                            currentBuyOrder.filled += availableQtyToGetFilled;
                            allBuyOrderAtThisPrice.totalAvailable -= availableQtyToGetFilled;
                            availableBuyerQty = 0;

                            if (currentBuyOrder.filled === currentBuyOrder.qty) {
                                allBuyOrderAtThisPrice.orders = allBuyOrderAtThisPrice.orders.filter(x => x.orderId !== currentBuyOrder.orderId);
                            }

                            if(this.orderbook.asks.get(bucketPrice)?.orders.length === 0){
                                this.orderbook.asks.delete(bucketPrice);
                            }

                            availableQtyToGetFilled = 0;

                            if (currentBuyOrder.filled === currentBuyOrder.qty) {
                                allBuyOrderAtThisPrice.orders = allBuyOrderAtThisPrice.orders.filter(x => x.orderId !== currentBuyOrder.orderId);
                            }

                            if(allBuyOrderAtThisPrice.orders.length === 0){
                                this.orderbook.bids.delete(bucketPrice)
                            }

                            return {
                                status: "filled",
                                fills,
                                filledQty:qty - availableQtyToGetFilled,
                                remainingQty: 0,
                                cancelledQty: 0,
                                message: "Order executed Successfully"
                            }
                        } else {
                            fills.push({
                                buyer: currentBuyOrder.userId,
                                seller: userId,
                                qty: availableBuyerQty,
                                price: bucketPrice
                            })
                            
                            allBuyOrderAtThisPrice.totalAvailable -= availableBuyerQty;
                            availableQtyToGetFilled -= availableBuyerQty;

                            allBuyOrderAtThisPrice.orders = allBuyOrderAtThisPrice.orders.filter(x => x.orderId !== currentBuyOrder.orderId);
                            j--;

                        }
                    }

                    if (allBuyOrderAtThisPrice.totalAvailable === 0) {
                        this.orderbook.bids.delete(bucketPrice);
                    }
                }

                if (availableQtyToGetFilled !== 0) {
                    return {
                        status: "partially_filled",
                        fills,
                        filledQty: qty - availableQtyToGetFilled,
                        cancelledQty: availableQtyToGetFilled,
                        remainingQty: 0,
                        message: "Order is partially filled"
                    }
                }
            }

        }

        throw new Error ("Invalid Order")
    }

    cancelorder(userId: string, type: "bids" | "asks", price: number, qty: number) {

    }

    bestAsk (){
        const bestAskPrice = [...this.orderbook.asks.keys()].sort((a , b) => a - b);
        return bestAskPrice[0];
    }
}

