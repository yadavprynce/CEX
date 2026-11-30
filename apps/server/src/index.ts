import express from "express";

const app = express();
app.use(express.json());

const PORT = 3000;

let INDEX : number = 0;
const balances = new Map();
const assetbalance = new Map();

const USERS : {id : number , username : string , password : string }[] = [];

app.post('/signup' , (req,res) => {
    const {username , password} = req.body ;

    if(USERS.find(u => u.username === username)){
        res.status(409).json({
            message : "User already exists"
        })
        return;
    }

    USERS.push({
        id: INDEX++ ,
        username : username,
        password : password
    })

    res.status(201).json({
        message : "User Created"
    })

})

app.post('/signin' , (req,res) => {
    const {username , password} = req.body;

    const findUser = USERS.find(u => u.username === username && u.password === password)
    if(!findUser){
        res.status(404).json({
            message : "User not found"
        })
    }

    res.status(200).json({
        message : "Signed in successfully"
    })
})

app.post('/balance/Onramp' , (req,res) => {
    const {username , balanceToOnramp} = req.body;

    const parsedBalanced = parseInt(balanceToOnramp , 10); 
    if (isNaN(parsedBalanced) || parsedBalanced <= 0){
        res.status(400).json({
            message : "Invalid Balance , It ca only be a positive number"
        })
    }

    const user = USERS.find(u => u.username === username);

    if(!user){
        res.status(404).json({
            message : "User not found"
        })
    }

    balances.set(user,parsedBalanced);

    res.status(200).json({
        message :"Deposited Successfully" ,
        CurrentBalance : balances.get(user!.username)
    })
})

app.post('/signup' , (req,res) => {
    
})

app.post('/balance/depositeAsset' , (req,res) => {
    
})

app.get('/balance/usd' , (req,res) => {
    
})

app.get('/balance/asset' , (req,res) => {
    
})

app.post('/order' , (req,res) => {
    
})

app.post('/cancel' , (req,res) => {
    
})

app.listen(3000);
console.log(`App is running on port ${PORT}`);