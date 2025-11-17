const express = require('express')
const path = require('path')
const {open} = require('sqlite')
const sqlite3 = require('sqlite3')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')

const app = express()
app.use(express.json())

const filepath = path.join(__dirname, 'covid19IndiaPortal.db')

let db = null

const initilizeserver = async () => {
  try {
    db = await open({
      filename: filepath,
      driver: sqlite3.Database,
    })

    app.listen(3000, () => {
      console.log('server STARTED AT 3000')
    })
  } catch (e) {
    console.log(`ERROR: ${e.message}`)
    process.exit(1)
  }
}

initilizeserver()

//Authentication
const authentication = (request, response, next) => {
  let jwttoken
  const auth = request.headers['authorization']
  if (auth !== undefined) {
    jwttoken = auth.split(' ')[1]
  }
  if (jwttoken === undefined) {
    response.status(401)
    response.send('Invalid JWT Token')
  } else {
    jwt.verify(jwttoken, 'SECRET', async (error, payload) => {
      if (error) {
        response.status(401)
        response.send('Invalid JWT Token')
      } else {
        request.username = payload.username
        next()
      }
    })
  }
}

//loginAPI1
app.post('/login/', async (request, response) => {
  const {username, password} = request.body
  const usercheck = `select * from user where username = "${username}";`
  const dbuser = await db.get(usercheck)
  if (dbuser === undefined) {
    response.status(400)
    response.send('Invalid user')
  } else {
    const ismatched = await bcrypt.compare(password, dbuser.password)
    if (ismatched === true) {
      const payload = {
        username: username,
      }
      const jwtToken = jwt.sign(payload, 'SECRET')
      response.send({jwtToken})
    } else {
      response.status(400)
      response.send('Invalid password')
    }
  }
})

app.get('/states/', authentication, async (request, response) => {
  const statesquery = `select * from state;`
  const dbstates = await db.all(statesquery)
  const rel1 = dbstates.map(i => {
    let {state_id, state_name, population} = i
    let j = {
      stateId: state_id,
      stateName: state_name,
      population: population,
    }
    return j
  })
  response.send(rel1)
})

app.get('/states/:stateId/', authentication, async (request, response) => {
  const {stateId} = request.params

  const statesquery = `select * from state where state_id = ${stateId};`

  const dbstates = await db.get(statesquery)
  let j = {
    stateId: dbstates.state_id,
    stateName: dbstates.state_name,
    population: dbstates.population,
  }
  response.send(j)
})

app.post('/districts/', authentication, async (request, response) => {
  const {districtName, stateId, cases, cured, active, deaths} = request.body
  const postquery = `
  insert into district(district_name, state_id, cases, cured, active, deaths)
  values(
    '${districtName}',
    ${stateId},
    ${cases},
    ${cured},
    ${active},
    ${deaths}
  )
  ;`
  const inserted = await db.run(postquery)
  response.send('District Successfully Added')
})

app.get(
  '/districts/:districtId/',
  authentication,
  async (request, response) => {
    const {districtId} = request.params

    const districtquery = `select * from district where district_id = ${districtId};`

    const dbdistrict = await db.get(districtquery)
    let {district_name, state_id, cases, cured, active, deaths} = dbdistrict
    let j = {
      districtId: parseInt(districtId),
      districtName: district_name,
      stateId: state_id,
      cases: cases,
      cured: cured,
      active: active,
      deaths: deaths,
    }
    response.send(j)
  },
)

app.delete(
  '/districts/:districtId/',
  authentication,
  async (request, response) => {
    const {districtId} = request.params

    const districtquery = `delete from district where district_id = ${districtId};`

    const dbdistrict = await db.run(districtquery)
    response.send('District Removed')
  },
)

app.put(
  '/districts/:districtId/',
  authentication,
  async (request, response) => {
    const {districtId} = request.params
    const {districtName, stateId, cases, cured, active, deaths} = request.body
    const districtquery = `
    update district
    set
    district_name = '${districtName}',
    state_id = ${stateId},
    cases = ${cases},
    cured = ${cured},
    active = ${active},
    deaths = ${deaths}

    where district_id = ${districtId};`

    const dbdistrict = await db.run(districtquery)
    response.send('District Details Updated')
  },
)

app.get(
  '/states/:stateId/stats/',
  authentication,
  async (request, response) => {
    const {stateId} = request.params

    const statesquery = `select 
  SUM(cases) as totalCases,
  SUM(cured) as totalCured,
  SUM(active) as totalActive,
  SUM(deaths) as totalDeaths
  from district where state_id = ${stateId};`

    const dbstates = await db.get(statesquery)
    const {totalCases, totalCured, totalActive, totalDeaths} = dbstates
    let i = {
      totalCases: totalCases,
      totalCured: totalCured,
      totalActive: totalActive,
      totalDeaths: totalDeaths,
    }
    response.send(i)
  },
)

module.exports = app
