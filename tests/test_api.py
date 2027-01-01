from fastapi import FastAPI
from fastapi.testclient import TestClient
from integration.fastapi_adapter import make_router


class Connection:
    async def fetchval(self, sql, *args):
        assert "job_analytics.filtered(" in sql
        assert str(args[0]) == "2026-11-30"
        if len(args) == 12:
            assert args[1:5] == (True,"23","23211",["C007"])
            assert args[-2:] == ("C007-23211-0","生産技術部")
            return {"postings": 2, "vacancies": 4, "long": 0, "credentials": [],
                    "matrix": [{"department":"生産技術部","skill_id":"python","postings":2}]}
        assert args[1:] == (True, "23", "23211", ["C007"], None, "fastapi", None, None, None)
        return {"groups": [{"dimension": "total", "key": "all", "postings": 5,
                            "firms": 1, "vacancies": 7, "long": 0,
                            "long_rate": 0, "salary": None}], "skills": []}


app = FastAPI()
app.include_router(make_router(lambda: Connection(), lambda: "test-viewer"))
client = TestClient(app)
path = "/api/v1/analytics/summary"
body = dict(month="2026-11", pref="23", city="23211", companies=["C007"], skill="fastapi")
response = client.post(path, json=body)
assert response.status_code == 200, response.text
assert response.json()["as_of"] == "2026-11-30"
assert response.json()["is_sample"] is True
for invalid in (dict(pref="13"), dict(month="2026-13"), dict(companies=["1", "2", "3", "4"]),
                dict(companies=["1","1"]), dict(sample_only=False)):
    assert client.post(path, json={**body, **invalid}).status_code == 422
print("OK: FastAPI route, month-end and scope validation (test connection)")

path = "/api/v1/analytics/status"
payload = dict(month="2026-11",pref="23",city="23211",companies=["C007"],
               site_id="C007-23211-0",department="生産技術部")
response = client.post(path, json=payload)
assert response.status_code == 200, response.text
assert response.json()["matrix"][0]["skill_id"] == "python"
for invalid in (dict(pref="13"),dict(site_id=" "),dict(is_sample=False)):
    assert client.post(path, json={**payload, **invalid}).status_code == 422
print("OK: status API, workplace and department scopes (test connection)")
