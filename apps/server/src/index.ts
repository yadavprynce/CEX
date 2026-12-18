import express from "express";

const app = express();
app.use(express.json());

const PORT = 3000;

let INDEX : number = 0;
const balances: Map<string , number> = new Map();
const assetbalance: Map< string , Map<string , number >> = new Map();

const USERS : {id : number , username : string , password : string }[] = [];

app.post('/signup' , (req,res) => {
    const {username , password} = req.body ;

    if(USERS.find(u => u.username === username)){
       return  res.status(409).json({
            message : "User already exists"
        })
        return;
    }

    USERS.push({
        id: INDEX++ ,
        username : username,
        password : password
    })

    balances.set(username , 0);
    assetbalance.set(username , new Map ([
    ]))

    res.status(201).json({
        message : "User Created"
    })

})

app.post('/signin' , (req,res) => {
    const {username , password} = req.body;

    const findUser = USERS.find(u => u.username === username && u.password === password)
    if(!findUser){
        return res.status(404).json({
            message : "User not found"
        })
    }

    res.status(200).json({
        message : "Signed in successfully"
    })
})

app.post('/balance/Onramp' , (req,res) => {
    const {username , balanceToOnramp} = req.body;

    const parsedBalanced = Number(balanceToOnramp); 
    if (!Number.isSafeInteger(parsedBalanced) || parsedBalanced <= 0){
        return  res.status(400).json({
            message : "Invalid Balance , It can only be a positive number"
        })
    }

    const user = USERS.find(u => u.username === username);

    if(!user){
        return res.status(404).json({
            message : "User not found"
        })
    }

    const currentBal = balances.get(username);

    if(currentBal === undefined){
        return res.status(500).json({
            message : "Balance not intialised"
        })
    }

    balances.set(username, currentBal+ parsedBalanced);

    res.status(200).json({
        message :"Deposited Successfully" ,
        CurrentBalance : balances.get(username)
    })
})

// app.post('/balance/depositeAsset' , (req,res) => {
    
// })

app.post('/balance/usd' , (req,res) => {
    const username = req.body;
  
    const user = USERS.find(u => u.username === username);

    if(!user){
        return res.status(404).json({
            message : "User Not found"
        })
    }

    const usdBalance = balances.get(user.username);

    res.status(200).json({
        message : "Balance fetched sucessfully" ,
        Balance : usdBalance
    })
})

app.get('/balance/asset' , (req,res) => {
    const username = req.body;

    const user = USERS.find(u => u.username === username);

    if(!user){
        return res.status(404).json({
            message : "Username not found"
        })
    }

    const assetB = assetbalance.get(user.username);

    res.status(200).json({
        assets : assetB
    });
})

app.post('/order' , (req,res) => {
    
})

app.post('/cancel' , (req,res) => {
    
})

app.listen(3000);
console.log(`App is running on port ${PORT}`);