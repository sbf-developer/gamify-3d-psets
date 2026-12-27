SELECT title
FROM movies
WHERE year = 2008;

SELECT birth
FROM people
WHERE name = 'Emma Stone';

SELECT title
FROM movies
WHERE year >= 2018
ORDER BY title;

SELECT COUNT(*)
FROM ratings
WHERE rating = 10.0;

SELECT title, year
FROM movies
WHERE title LIKE 'Harry Potter%'
ORDER BY year;

SELECT AVG(ratings.rating)
FROM ratings
JOIN movies ON ratings.movie_id = movies.id
WHERE movies.year = 2012;

SELECT movies.title, ratings.rating
FROM movies
JOIN ratings ON movies.id = ratings.movie_id
WHERE movies.year = 2010
ORDER BY ratings.rating DESC, movies.title;

SELECT people.name
FROM people
JOIN stars ON people.id = stars.person_id
JOIN movies ON stars.movie_id = movies.id
WHERE movies.title = 'Toy Story';

SELECT name
FROM people
WHERE id IN (
    SELECT stars.person_id
    FROM stars
    JOIN movies ON stars.movie_id = movies.id
    WHERE movies.year = 2004
)
ORDER BY birth;

SELECT name
FROM people
WHERE id IN (
    SELECT directors.person_id
    FROM directors
    JOIN ratings ON directors.movie_id = ratings.movie_id
    WHERE ratings.rating >= 9.0
);

SELECT movies.title
FROM movies
JOIN ratings ON movies.id = ratings.movie_id
JOIN stars ON movies.id = stars.movie_id
JOIN people ON stars.person_id = people.id
WHERE people.name = 'Chadwick Boseman'
ORDER BY ratings.rating DESC, movies.title
LIMIT 5;

SELECT title
FROM movies
WHERE id IN (
    SELECT stars.movie_id
    FROM stars
    JOIN people ON stars.person_id = people.id
    WHERE people.name = 'Johnny Depp'
)
  AND id IN (
    SELECT stars.movie_id
    FROM stars
    JOIN people ON stars.person_id = people.id
    WHERE people.name = 'Helena Bonham Carter'
);

WITH kevin_bacon AS (
    SELECT id
    FROM people
    WHERE name = 'Kevin Bacon' AND birth = 1958
)
SELECT name
FROM people
WHERE id IN (
    SELECT person_id
    FROM stars
    WHERE movie_id IN (
        SELECT movie_id
        FROM stars
        WHERE person_id IN (SELECT id FROM kevin_bacon)
    )
)
  AND id NOT IN (SELECT id FROM kevin_bacon);
