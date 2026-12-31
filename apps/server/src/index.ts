import express from "express";
import { Orderbook } from "./orderbook.js";

const app = express();
app.use(express.json());

const PORT = 3000;



interface OrderRequest {
    side: "bid" | "ask",
    type: "market" | "limit",
    qty: number,
    price: number,
    asset: string
}


let INDEX: number = 0;
const balances: Map<string, { available: number, locked: number }> = new Map();
const assetbalance: Map<string, Map<string, { available: number, locked: number }>> = new Map();
const orderbooks = new Map<string, Orderbook>();
const USERS: { id: number, username: string, password: string }[] = [];


app.post('/signup', (req, res) => {
    const { username, password } = req.body;

    if (USERS.find(u => u.username === username)) {
        return res.status(409).json({
            message: "User already exists"
        })

    }

    USERS.push({
        id: INDEX++,
        username: username,
        password: password
    })

    balances.set(username, { available: 0, locked: 0 });
    assetbalance.set(username, new Map([
    ]))

    res.status(201).json({
        message: "User Created"
    })

})

app.post('/signin', (req, res) => {
    const { username, password } = req.body;

    const findUser = USERS.find(u => u.username === username && u.password === password)
    if (!findUser) {
        return res.status(404).json({
            message: "User not found"
        })
    }

    res.status(200).json({
        message: "Signed in successfully"
    })
})

//Dummy
app.post('/balance/Onramp', (req, res) => {
    const { username, balanceToOnramp } = req.body;

    const parsedBalanced = Number(balanceToOnramp);
    if (!Number.isSafeInteger(parsedBalanced) || parsedBalanced <= 0) {
        return res.status(400).json({
            message: "Invalid Balance , It can only be a positive number"
        })
    }

    const user = USERS.find(u => u.username === username);

    if (!user) {
        return res.status(404).json({
            message: "User not found"
        })
    }

    const currentBal = balances.get(username)?.available ?? 0;

    balances.set(username, {
        available: currentBal + parsedBalanced,
        locked: balances.get(username)?.locked!
    });

    res.status(200).json({
        message: "Deposited Successfully",
        CurrentBalance: balances.get(username)
    })
})

//Dummy
app.post('/balance/depositeAsset', (req, res) => {
    const { username, symbol, qty } = req.body;

    const parsedQty = Number(qty)

    if (!Number.isSafeInteger(parsedQty)) {
        return res.status(400).json({
            message: "Invalid Quantity , It can only be a positive number"
        })
    }

    const user = USERS.find(u => u.username === username);

    if (!user) {
        return res.status(404).json({
            message: "User not found"
        })
    }

    const userAssets = assetbalance.get(username)!;
    const current = userAssets.get(symbol);

    if (current) {
        current.available += parsedQty;
    } else {
        userAssets.set(symbol, { available: parsedQty, locked: 0 });
    }

    const balanceNow = userAssets.get(symbol)!.available;
        
    res.status(200).json({
        message: `${symbol} balance is ${balanceNow} `
    })

})

app.post('/balance/usd', (req, res) => {
    const {username} = req.body;

    const user = USERS.find(u => u.username === username);

    if (!user) {
        return res.status(404).json({
            message: "User Not found"
        })
    }

    const usdBalance = balances.get(user.username);

    res.status(200).json({
        message: "Balance fetched sucessfully",
        Balance: usdBalance
    })
})

app.post('/balance/asset', (req, res) => {
    const {username} = req.body;

    const user = USERS.find(u => u.username === username);

    if (!user) {
        return res.status(404).json({
            message: "Username not found"
        })
    }

    const assetB = assetbalance.get(user.username);

    res.status(200).json({
        assets: assetB
    });
})

app.post('/order', (req, res) => {
    const username = req.headers["username"] as string;
    const body = req.body as OrderRequest;

    const user = USERS.find(u => u.username === username);

    if (!user) {
        return res.status(404).json({
            message: "Username not found"
        })
    }

    if (body.side == "bid") {

        let usd = balances.get(username)!;
        let price;
        //locking amountToSpend (funds) , but one problem is here that for a market order we dont know how much to lock bcz we dont need price in it 

        //putting a cap on locked balances for market buy orders

        if (body.type === "market") {
            const orderbookExists = orderbooks.get(body.asset);
            if (orderbookExists === undefined) {
                return res.status(400).json({
                    message: "No seller available to sell"
                })
            }

            const bestAsk = orderbookExists.bestAsk();

            if (bestAsk === undefined) {
                return res.status(400).json({
                    message: "No seller available to sell"
                })
            }

            price = 1.05 * bestAsk;
            const expectedAmountCap = 1.05 * bestAsk * body.qty;

            if (usd?.available < expectedAmountCap) {
                return res.status(400).json({
                    message: "You dont have enough balance to make an order"
                })
            }

            usd.available -= expectedAmountCap;
            usd.locked += expectedAmountCap;

        } else {
            price = body.price;
            const amountToSpend = body.price * body.qty;

            if (amountToSpend > usd.available) {
                return res.status(400).json({ message: "You dont have enough balance to make this order" })
            }

            usd.available -= amountToSpend;
            usd.locked += amountToSpend

        }

        const orderBookExists = orderbooks.get(body.asset);

        if (orderBookExists === undefined) {
            orderbooks.set(body.asset, new Orderbook(body.asset));
        }

        const existingorderBook = orderbooks.get(body.asset)!;

        const order = existingorderBook.addorder(user.username, body.side, price, body.qty, body.type);

        //now we need to keep the right track of balances and update them as order gets filled or cancelled 

        const fills = order.fills;

        const balance_to_realease = order.cancelledQty * price;

        usd.locked -= balance_to_realease
        usd.available += balance_to_realease;



        if (fills.length === 0) {
            return res.json({
                order
            })
        }

        for (const f of order.fills) {
            const buyerBalance = balances.get(f.buyer)!;
            buyerBalance.locked -= f.price * f.qty;

            const buyerAssetBalance = assetbalance.get(f.buyer)!.get(body.asset);
            if (buyerAssetBalance) {
                buyerAssetBalance.available = buyerAssetBalance.available + f.qty
            } else {
                assetbalance.get(f.buyer)?.set(body.asset, {
                    available: f.qty,
                    locked: 0
                })
            }

            const sellerBalance = balances.get(f.seller)!;
            sellerBalance.available = sellerBalance.available + (f.qty * f.price);

            const sellerAssetBalance = assetbalance.get(f.seller)!.get(body.asset)!;
            sellerAssetBalance.locked = sellerAssetBalance.locked - f.qty;

            //returning the diffrence means when the user's buy is filled at the lower price , there is some extra balance locked so we need to release that

            if (f.buyer === username) {
                const difference = (f.qty * price) - (f.qty * f.price);
                buyerBalance.locked -= difference;
                buyerBalance.available += difference;
            }

        }

        res.status(200).json(
            order
        )
    }

    if (body.side == "ask") {
        const asset = body.asset;
        //locking assets until the order get executed

        const sellerAsset = assetbalance.get(username)!.get(body.asset);

        if (sellerAsset === undefined) {
            return res.status(400).json({
                message: "You dont have suffiecient asset to sell"
            })
        }

        if (body.qty > sellerAsset.available) {
            return res.status(400).json({ message: "You dont have suffiecient asset to sell" })
        }

        sellerAsset.available -= body.qty;
        sellerAsset.locked += body.qty;
        // assetbalance.get(username)?.set(body.asset, {
        //     available: availableAsset - body.qty,
        //     locked: lockedAsset + body.qty
        // })

        const orderbookExists = orderbooks.get(body.asset);

        let order;

        if (orderbookExists === undefined) {
            orderbooks.set(body.asset, new Orderbook(body.asset));
            order = orderbooks.get(body.asset)?.addorder(username, body.side, body.price, body.qty, body.type)
        } else {
            order = orderbookExists.addorder(username, body.side, body.price, body.qty, body.type)
        }



        if (order === undefined) {

            sellerAsset.locked -= body.qty;
            sellerAsset.available += body.qty;

            return res.status(500).json({
                message: "Internal Server Error"
            })

        }


        const cancelledAsset = order.cancelledQty;

        sellerAsset.locked -= cancelledAsset;
        sellerAsset.available += cancelledAsset;


        const fills = order!.fills;

        if (fills.length === 0) {
            return res.status(200).json({
                message: "order placed",
                order
            })
        }

        for (const f of fills) {
            const buyerBalance = balances.get(f.buyer)!;
            buyerBalance.locked -= (f.price * f.qty);

            const buyerAssetBalance = assetbalance.get(f.buyer)!.get(body.asset);
            if (buyerAssetBalance) {
                buyerAssetBalance.available += f.qty;

            } else {
                assetbalance.get(f.buyer)?.set(body.asset, {
                    available: f.qty,
                    locked: 0
                })
            }

            const sellerBalance = balances.get(f.seller)!;
            sellerBalance.available = sellerBalance.available + (f.qty * f.price);

            const sellerAssetBalance = assetbalance.get(f.seller)!.get(body.asset)!;
            sellerAssetBalance.locked = sellerAssetBalance.locked - f.qty;

        }

        res.status(200).json(
            order
        )
    }
})


app.post('/cancel', (req, res) => {

})

app.listen(3000);
console.log(`App is running on port ${PORT}`);