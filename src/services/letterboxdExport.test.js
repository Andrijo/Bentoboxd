import { describe, expect, it } from "vitest"
import { createZip } from "../test/zip.js"
import { readExport } from "./letterboxdExport.js"

const DIARY = `Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date
2020-01-02,Dune,1984,https://boxd.it/a,3,,,2020-01-01
2022-05-02,Dune,2021,https://boxd.it/b,4.5,Yes,"cine, imax",2022-05-01
2021-03-02,Heat,1995,https://evil.com/x,,,,2021-03-01
`
const WATCHED = `Date,Name,Year,Letterboxd URI
2019-01-01,Alien,1979,https://boxd.it/c
2020-01-02,Dune,1984,https://boxd.it/d
`
const EXPORT = {
  "profile.csv": "Date Joined,Username\n2019-01-01,ana\n",
  "diary.csv": DIARY,
  "watched.csv": WATCHED,
  "ratings.csv":
    "Date,Name,Year,Letterboxd URI,Rating\n2019-01-01,Alien,1979,https://boxd.it/c,5\n",
  "reviews.csv": 'Date,Name,Year,Review\n2020-01-02,Dune,1984,"una\nreseña"\n',
  "likes/films.csv": "Date,Name,Year,Letterboxd URI\n2022-05-02,Dune,2021,https://boxd.it/b\n",
  "deleted/diary.csv": DIARY.replace("Heat", "Borrada"),
}

const zipFile = (files, name = "letterboxd-ana-2026-01-01-10-00-utc.zip") =>
  new File([createZip(files)], name)
const csvFile = (text, name) => new File([text], name)

describe("readExport", () => {
  it("une diario, vistas, notas y me gusta, de lo más reciente a lo más antiguo", async () => {
    const { username, movies, reviewCount, complete } = await readExport(zipFile(EXPORT))

    expect({ username, reviewCount, complete }).toEqual({
      username: "ana",
      reviewCount: 1,
      complete: true,
    })
    expect(movies.map(({ title, year }) => `${title} ${year}`)).toEqual([
      "Dune 2021",
      "Heat 1995",
      "Dune 1984",
      "Alien 1979",
    ])
    expect(movies[0]).toMatchObject({
      rating: 4.5,
      liked: true,
      rewatch: true,
      tags: ["cine", "imax"],
      watchedDate: "2022-05-01",
      link: "https://boxd.it/b",
    })
    expect(movies[2].liked).toBe(false)
    expect(movies[3]).toMatchObject({ rating: 5, watchedDate: null })
  })

  it("no enlaza a sitios ajenos a Letterboxd", async () => {
    const { movies } = await readExport(csvFile(DIARY, "diary.csv"))
    expect(movies[1].link).toBe("https://letterboxd.com/search/Heat/")
  })

  it("toma el usuario del nombre del ZIP si falta profile.csv", async () => {
    const { username } = await readExport(zipFile({ "diary.csv": DIARY }))
    expect(username).toBe("ana")
  })

  it("acepta el export dentro de una carpeta", async () => {
    const files = { "letterboxd-ana-2026/diary.csv": DIARY }
    expect((await readExport(zipFile(files, "otro.zip"))).movies).toHaveLength(3)
  })

  it("acepta diary.csv y watched.csv sueltos", async () => {
    expect(await readExport(csvFile(DIARY, "diary.csv"))).toMatchObject({
      username: null,
      complete: false,
    })
    expect((await readExport(csvFile(WATCHED, "watched.csv"))).movies).toHaveLength(2)
  })

  it("rechaza lo que no es un export de películas vistas", async () => {
    const invalid = { code: "EXPORT_INVALID" }
    await expect(readExport(csvFile(WATCHED, "watchlist.csv"))).rejects.toMatchObject(invalid)
    await expect(readExport(csvFile("a,b\n1,2", "x.csv"))).rejects.toMatchObject(invalid)
    await expect(readExport(zipFile({ "foto.txt": "x" }))).rejects.toMatchObject(invalid)
    await expect(readExport(csvFile(WATCHED.split("\n")[0], "watched.csv"))).rejects.toMatchObject({
      code: "EXPORT_EMPTY",
    })
  })
})
