//either we can create this as object or class 
interface Fill {
    buyer: string,
    seller: string,
    price: number,
    qty: number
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

    addorder(userId: string, side: "bid" | "ask", price: number, qty: number, type: "market" | "limit") {

        if (type == "limit") {
            let fills: Fill[] = [];
            if (side == "bid") {
                const askPrices = [...this.orderbook.asks.keys()].sort((a, b) => a - b); // this will give us all the keys of asks' map and sorts it in ascending in an array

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

                                break;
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
                    } else {
                        existingPriceLvl.orders.push({
                            userId: userId,
                            filled: qty - originalUserLeftQty,
                            qty: qty,
                            orderId: Math.random()
                        });

                        existingPriceLvl.totalAvailable += originalUserLeftQty;
                    }
                }
            }

            if (side == "ask") {

            } return fills;
        }
        if (type == "market") {
            let fills: Fill[] = [];

            if (side == "bid") {

                const askPrices = [...this.orderbook.asks.keys()].sort((a, b) => (a - b));

                if (askPrices.length == 0) {
                    return {
                        message: "No sell orders available"
                    }
                }

                let totalQtyLeftToFill = qty;

                for (let i = 0; i < askPrices.length; i++) {
                    const bucketPrice = askPrices[i];
                    if (bucketPrice === undefined) {
                        continue;
                    }
                    const individualAskOrders = this.orderbook.asks.get(bucketPrice);
                    if (individualAskOrders === undefined || individualAskOrders.orders === undefined) {
                        continue;
                    }

                    for (let j = 0; j < individualAskOrders?.orders.length; j++) {
                        const currentSellOrder = individualAskOrders.orders[j]!;

                        if (currentSellOrder?.qty - currentSellOrder.filled >= totalQtyLeftToFill) {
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
                                individualAskOrders.orders = individualAskOrders.orders.filter(x => x.orderId !== currentSellOrder.orderId)
                            }

                            break;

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

                    return {
                        FilledQty : qty,
                        message : "Order Excuted Successfully",
                        fills
                    }
                }

                if (totalQtyLeftToFill !== 0) {
                    return {
                        totalFilledQty: qty - totalQtyLeftToFill,
                        message: `Only ${qty - totalQtyLeftToFill} quantity could get filled , rest is cancelled`,
                        fills
                    }
                }

            }

            if (side == "ask") {

            }


        }
    }

    cancelorder(userId: string, type: "bids" | "asks", price: number, qty: number) {

    }
}

