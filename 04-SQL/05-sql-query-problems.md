# SQL Query Problems (SQL Server / T-SQL)

All queries run on **SQL Server 2016+** (tested on SQL Server 2019). To practise online use **dbfiddle.uk** or **sqlfiddle** with
"SQL Server": paste the **setup script** first, then any query below. Expected results are shown in the comments.

---

## Setup script (run once)

```sql
CREATE TABLE Departments (DeptId INT PRIMARY KEY, DeptName VARCHAR(50) NOT NULL);
CREATE TABLE Employees (
    EmpId INT PRIMARY KEY, Name VARCHAR(50) NOT NULL, Salary DECIMAL(10,2) NOT NULL,
    DeptId INT NULL REFERENCES Departments(DeptId), ManagerId INT NULL REFERENCES Employees(EmpId),
    HireDate DATE NOT NULL, Email VARCHAR(100) NULL);

INSERT INTO Departments VALUES (1,'IT'),(2,'HR'),(3,'Finance'),(4,'Legal');
INSERT INTO Employees VALUES
 (1,'John' ,10000,1,NULL,'2019-03-01','john@x.com'),
 (2,'Mark' , 7500,1,1   ,'2024-05-10','mark@x.com'),
 (3,'Alice', 9000,2,1   ,'2024-01-15','alice@x.com'),
 (4,'Bob'  , 4000,2,3   ,'2021-07-01','bob@x.com'),
 (5,'Carol',12000,3,1   ,'2025-09-20','carol@x.com'),
 (6,'Dave' , 9000,1,2   ,'2025-11-01','dave@x.com'),
 (7,'Eve'  , 6000,1,2   ,'2022-02-14','mark@x.com');   -- duplicate email on purpose

CREATE TABLE Students (StudentId INT PRIMARY KEY, Name VARCHAR(50), Section CHAR(1), Marks INT);
INSERT INTO Students VALUES (1,'Asha','A',91),(2,'Ravi','A',78),(3,'Meera','B',91),(4,'Kiran','B',55),(5,'Arun','B',91),(6,'Sana','C',66);

CREATE TABLE Customers (CustomerId INT PRIMARY KEY, Name VARCHAR(50));
CREATE TABLE Orders (OrderId INT PRIMARY KEY, CustomerId INT REFERENCES Customers(CustomerId), OrderDate DATE);
CREATE TABLE OrderItems (OrderId INT REFERENCES Orders(OrderId), ProductId INT, Quantity INT, UnitPrice DECIMAL(10,2));
CREATE TABLE Dispatches (DispatchId INT PRIMARY KEY, OrderId INT REFERENCES Orders(OrderId), DispatchedOn DATE);
INSERT INTO Customers VALUES (1,'Acme'),(2,'Globex'),(3,'Initech');
INSERT INTO Orders VALUES (101,1,'2025-01-05'),(102,1,'2025-02-10'),(103,2,'2025-02-11'),(104,3,'2025-03-01');
INSERT INTO OrderItems VALUES (101,1,10,500),(101,2,5,200),(102,1,2,500),(103,3,1,15000),(104,2,3,200);
INSERT INTO Dispatches VALUES (1,101,'2025-01-06'),(2,103,'2025-02-12');

CREATE TABLE Projects (Id INT PRIMARY KEY, Name VARCHAR(50));
CREATE TABLE Tasks (TaskId INT PRIMARY KEY, ProjectId INT REFERENCES Projects(Id), Description VARCHAR(50), IsActive BIT);
INSERT INTO Projects VALUES (1,'Project1'),(2,'Project2'),(3,'Project3');
INSERT INTO Tasks VALUES (1,1,'Some',1),(2,1,'Some2',1),(3,1,'Some3',1),(4,2,'Some3',1),(5,2,'Other',0),(6,3,'X',1);

CREATE TABLE Folders (FolderId INT PRIMARY KEY, FolderName VARCHAR(50));
CREATE TABLE Files (FileId INT IDENTITY PRIMARY KEY, FolderId INT REFERENCES Folders(FolderId), FileName VARCHAR(50));
INSERT INTO Folders VALUES (1,'Docs'),(2,'Images'),(3,'Music'),(4,'Videos'),(5,'Temp');
INSERT INTO Files (FolderId, FileName)
SELECT f.FolderId, CONCAT('file', n.n)
FROM Folders f
CROSS APPLY (SELECT TOP (CASE f.FolderId WHEN 1 THEN 15 WHEN 2 THEN 12 WHEN 3 THEN 20 WHEN 4 THEN 11 ELSE 3 END)
                    ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) AS n FROM sys.all_objects) n;   -- 15,12,20,11,3 files
```

---

## 1. N-th highest salary (2nd / 3rd / 5th) — the most asked SQL question

**Difficulty:** Easy · **Asked:** 11 times in the question bank

```sql
-- A) DENSE_RANK: handles ties correctly (two people on 9000 share rank 3)
SELECT Name, Salary
FROM (SELECT Name, Salary, DENSE_RANK() OVER (ORDER BY Salary DESC) AS rnk FROM Employees) t
WHERE rnk = 2;                                   -- John 10000.00
```
```sql
-- B) Just the value: OFFSET/FETCH over DISTINCT salaries
SELECT DISTINCT Salary FROM Employees ORDER BY Salary DESC OFFSET 2 ROWS FETCH NEXT 1 ROWS ONLY;   -- 3rd highest: 9000.00
```
```sql
-- C) Classic subquery (2nd highest)
SELECT MAX(Salary) AS SecondHighest FROM Employees WHERE Salary < (SELECT MAX(Salary) FROM Employees);   -- 10000.00
```
```sql
-- D) TOP-based (N = 3)
SELECT TOP 1 Salary FROM (SELECT DISTINCT TOP 3 Salary FROM Employees ORDER BY Salary DESC) t ORDER BY Salary ASC;   -- 9000.00
```
```sql
-- E) Correlated subquery: N-1 distinct salaries are greater (N = 3)
SELECT DISTINCT e1.Salary FROM Employees e1
WHERE 2 = (SELECT COUNT(DISTINCT e2.Salary) FROM Employees e2 WHERE e2.Salary > e1.Salary);   -- 9000.00
```
**ROW_NUMBER vs RANK vs DENSE_RANK** (salaries 12000, 10000, 9000, 9000, 7500):

| Salary | ROW_NUMBER | RANK | DENSE_RANK |
|---|---|---|---|
| 12000 | 1 | 1 | 1 |
| 10000 | 2 | 2 | 2 |
| 9000 | 3 | 3 | 3 |
| 9000 | 4 | 3 | 3 |
| 7500 | 5 | **5** (gap) | **4** (no gap) |

Use **DENSE_RANK** for "N-th highest salary" (ties share a rank, no gaps); ROW_NUMBER to pick exactly one row; RANK for competition ranking.

```sql
SELECT Name, Salary,
       ROW_NUMBER() OVER (ORDER BY Salary DESC) AS RowNum,
       RANK()       OVER (ORDER BY Salary DESC) AS Rnk,
       DENSE_RANK() OVER (ORDER BY Salary DESC) AS DenseRnk
FROM Employees;
```

---

## 2. Highest / N-th highest salary in EACH department

**Difficulty:** Medium · **Asked:** 6 times in the question bank

```sql
-- Top earner(s) per department
SELECT d.DeptName, e.Name, e.Salary
FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS rnk FROM Employees) e
JOIN Departments d ON d.DeptId = e.DeptId
WHERE e.rnk = 1
ORDER BY d.DeptName;
-- Finance Carol 12000 | HR Alice 9000 | IT John 10000
```
```sql
-- 3rd highest per department (asked): rnk = 3. IT salaries are 10000, 9000, 7500, 6000 -> 3rd = Mark 7500 (other depts have < 3 distinct salaries)
SELECT d.DeptName, e.Name, e.Salary
FROM (SELECT *, DENSE_RANK() OVER (PARTITION BY DeptId ORDER BY Salary DESC) AS rnk FROM Employees) e
JOIN Departments d ON d.DeptId = e.DeptId
WHERE e.rnk = 3;                                  -- IT Mark 7500.00
```
```sql
-- Max, total, average salary per department (aggregate functions)
SELECT d.DeptName, COUNT(e.EmpId) AS Headcount, MAX(e.Salary) AS MaxSalary, SUM(e.Salary) AS Total, AVG(e.Salary) AS AvgSalary
FROM Departments d LEFT JOIN Employees e ON e.DeptId = d.DeptId
GROUP BY d.DeptName
ORDER BY d.DeptName;
-- Legal shows 0 / NULLs because of the LEFT JOIN
```

---

## 3. Top N employees by salary

**Difficulty:** Easy · **Asked:** 4 times in the question bank

```sql
SELECT TOP (3) Name, Salary FROM Employees ORDER BY Salary DESC;                 -- Carol, John, then one of the 9000s
SELECT TOP (3) WITH TIES Name, Salary FROM Employees ORDER BY Salary DESC;       -- Carol, John, Alice, Dave (ties included)
```

---

## 4. Duplicates — find them, delete them, keep the first

**Difficulty:** Medium · **Asked:** 5 times in the question bank

```sql
-- Find duplicate emails
SELECT Email, COUNT(*) AS Cnt FROM Employees GROUP BY Email HAVING COUNT(*) > 1;   -- mark@x.com 2
```
```sql
-- Select the first record among duplicates (lowest EmpId per email)
SELECT EmpId, Name, Email
FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY Email ORDER BY EmpId) AS rn FROM Employees) t
WHERE rn = 1 AND Email = 'mark@x.com';            -- 2 Mark
```
```sql
-- Delete duplicates using a CTE (keeps rn = 1). Wrapped in a transaction and rolled back so the data stays for the next queries.
BEGIN TRAN;
WITH Dups AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY Email ORDER BY EmpId) AS rn FROM Employees
)
DELETE FROM Dups WHERE rn > 1;
SELECT COUNT(*) AS RemainingRows FROM Employees;  -- 6
ROLLBACK;
```
**"How to find whether two rows are duplicates?"** — define which columns make a duplicate, `GROUP BY` those columns `HAVING COUNT(*) > 1`.

---

## 5. Employee with manager name (self join) — exact format asked

**Difficulty:** Medium · **Asked:** 4 times in the question bank

*Asked as: "Table Employee_mst (Id, Name, ManagerId, DepartmentId, Salary) and Department_mst (Id, Name). Return
ID, Name, ManagerName ('N/A' if null), DepartmentName, Salary."*

```sql
SELECT e.EmpId AS Id, e.Name, ISNULL(m.Name, 'N/A') AS ManagerName, d.DeptName AS DepartmentName, e.Salary
FROM Employees e
LEFT JOIN Employees m   ON m.EmpId = e.ManagerId          -- LEFT: the top manager has no manager
LEFT JOIN Departments d ON d.DeptId = e.DeptId
ORDER BY e.EmpId;
-- 1 John N/A IT 10000 | 2 Mark John IT 7500 | 3 Alice John HR 9000 | 4 Bob Alice HR 4000 ...
```
```sql
-- Employees earning more than their manager (single query)
SELECT e.Name, e.Salary, m.Name AS Manager, m.Salary AS ManagerSalary
FROM Employees e JOIN Employees m ON m.EmpId = e.ManagerId
WHERE e.Salary > m.Salary;                         -- Carol (12000 > John 10000), Dave (9000 > Mark 7500)
```

---

## 6. GROUP BY with HAVING

**Difficulty:** Easy · **Asked:** 14 times in the question bank

```sql
-- Department-wise employee count where the department has more than 3 employees
SELECT d.DeptName, COUNT(*) AS EmpCount
FROM Employees e JOIN Departments d ON d.DeptId = e.DeptId
GROUP BY d.DeptName
HAVING COUNT(*) > 3;                               -- IT 4
```
```sql
-- Departments where the average salary > 5000 considering only employees hired after 2020
SELECT d.DeptName, AVG(e.Salary) AS AvgSalary
FROM Employees e JOIN Departments d ON d.DeptId = e.DeptId
WHERE e.HireDate > '2020-12-31'                    -- WHERE filters ROWS before grouping
GROUP BY d.DeptName
HAVING AVG(e.Salary) > 5000                        -- HAVING filters GROUPS after aggregation
ORDER BY d.DeptName;                               -- Finance 12000 | HR 6500 | IT 7500
```

---

## 7. Running total / window functions / LAG-LEAD

**Difficulty:** Hard · **Asked:** 33 times in the question bank

```sql
SELECT Name, HireDate, Salary,
       SUM(Salary) OVER (ORDER BY HireDate ROWS UNBOUNDED PRECEDING) AS RunningTotal,
       SUM(Salary) OVER (PARTITION BY DeptId)                         AS DeptTotal,
       LAG(Name)   OVER (ORDER BY HireDate)                           AS PreviousHire,
       LEAD(Name)  OVER (ORDER BY HireDate)                           AS NextHire
FROM Employees
ORDER BY HireDate;
-- John 10000 | Bob 14000 | Eve 20000 | Alice 29000 | Mark 36500 | Carol 48500 | Dave 57500
```
**LAG/LEAD** read a value from the previous/next row without a self join (month-over-month change, gaps between events).

---

## 8. Orders: totals, not dispatched, big spenders, top orders

**Difficulty:** Medium · **Asked:** 8 times in the question bank

```sql
-- Join two tables and get SUM(Quantity * UnitPrice) per order
SELECT o.OrderId, SUM(i.Quantity * i.UnitPrice) AS OrderTotal
FROM Orders o JOIN OrderItems i ON i.OrderId = o.OrderId
GROUP BY o.OrderId ORDER BY o.OrderId;             -- 101 6000 | 102 1000 | 103 15000 | 104 600
```
```sql
-- Orders that are NOT dispatched (anti-join) - three equivalent ways
SELECT o.OrderId FROM Orders o LEFT JOIN Dispatches d ON d.OrderId = o.OrderId WHERE d.OrderId IS NULL;   -- 102, 104
SELECT o.OrderId FROM Orders o WHERE NOT EXISTS (SELECT 1 FROM Dispatches d WHERE d.OrderId = o.OrderId);
SELECT OrderId FROM Orders EXCEPT SELECT OrderId FROM Dispatches;
```
```sql
-- Customers who spent more than 10000 (FK joins)
SELECT c.Name, SUM(i.Quantity * i.UnitPrice) AS TotalSpent
FROM Customers c
JOIN Orders o     ON o.CustomerId = c.CustomerId
JOIN OrderItems i ON i.OrderId = o.OrderId
GROUP BY c.Name
HAVING SUM(i.Quantity * i.UnitPrice) > 10000;      -- Globex 15000
```
```sql
-- Top 2 orders of a customer
SELECT TOP (2) o.OrderId, o.OrderDate FROM Orders o WHERE o.CustomerId = 1 ORDER BY o.OrderDate DESC;   -- 102, 101
```
```sql
-- Total sale amount of a product in a period (and which index helps)
SELECT i.ProductId, SUM(i.Quantity * i.UnitPrice) AS SaleAmount
FROM OrderItems i JOIN Orders o ON o.OrderId = i.OrderId
WHERE i.ProductId = 1 AND o.OrderDate >= '2025-01-01' AND o.OrderDate < '2025-03-01'
GROUP BY i.ProductId;                              -- 1 6000
-- Index idea: Orders(OrderDate) INCLUDE (OrderId) and OrderItems(ProductId, OrderId) INCLUDE (Quantity, UnitPrice)
```
```sql
-- A view: each customer's name with total order amount (asked to write a CREATE VIEW)
CREATE VIEW dbo.vCustomerTotals AS
SELECT c.CustomerId, c.Name, ISNULL(SUM(i.Quantity * i.UnitPrice), 0) AS TotalOrderAmount
FROM Customers c
LEFT JOIN Orders o     ON o.CustomerId = c.CustomerId
LEFT JOIN OrderItems i ON i.OrderId = o.OrderId
GROUP BY c.CustomerId, c.Name;
```
```sql
SELECT * FROM dbo.vCustomerTotals ORDER BY CustomerId;   -- Acme 7000 | Globex 15000 | Initech 600
```

---

## 9. Projects with more than 2 active tasks; top folders with > 10 files

**Difficulty:** Medium · **Asked:** 2 times in the question bank

```sql
SELECT p.Id, p.Name, COUNT(*) AS ActiveTasks
FROM Projects p JOIN Tasks t ON t.ProjectId = p.Id
WHERE t.IsActive = 1
GROUP BY p.Id, p.Name
HAVING COUNT(*) > 2;                                -- 1 Project1 3
```
```sql
-- Top 3 folder names containing more than 10 files
SELECT TOP (3) f.FolderName, COUNT(*) AS FileCount
FROM Folders f JOIN Files fl ON fl.FolderId = f.FolderId
GROUP BY f.FolderName
HAVING COUNT(*) > 10
ORDER BY FileCount DESC;                            -- Music 20 | Docs 15 | Images 12
```

---

## 10. Students: topper per section, top scorer

**Difficulty:** Medium · **Asked:** 4 times in the question bank

```sql
-- Topper(s) in each section (ties included)
SELECT Section, Name, Marks
FROM (SELECT *, RANK() OVER (PARTITION BY Section ORDER BY Marks DESC) AS rnk FROM Students) s
WHERE rnk = 1
ORDER BY Section, Name;                             -- A Asha 91 | B Arun 91 | B Meera 91 | C Sana 66
```
```sql
-- Student(s) with the highest marks overall
SELECT Name, Marks FROM Students WHERE Marks = (SELECT MAX(Marks) FROM Students);   -- Asha, Meera, Arun
```

---

## 11. Dates: joined in the last 3 months, next 30 days

**Difficulty:** Easy · **Asked:** 5 times in the question bank

```sql
-- Relative to a fixed "today" so the result is reproducible; in real code use CAST(GETDATE() AS DATE)
DECLARE @today DATE = '2025-12-01';
SELECT Name, HireDate FROM Employees
WHERE HireDate > DATEADD(MONTH, -3, @today) AND HireDate <= @today;   -- Carol, Dave
```
```sql
-- All dates from today to the next 30 days (recursive CTE)
WITH Dates AS (
    SELECT CAST(GETDATE() AS DATE) AS d
    UNION ALL
    SELECT DATEADD(DAY, 1, d) FROM Dates WHERE d < DATEADD(DAY, 30, CAST(GETDATE() AS DATE))
)
SELECT d FROM Dates OPTION (MAXRECURSION 100);      -- 31 rows (today + 30 days)
```

---

## 12. Recursive CTE — manager hierarchy

**Difficulty:** Hard · **Asked:** 3 times in the question bank

*Asked as: "Employee table with EId, EName, ManagerId — get the hierarchy of managers", "recursive CTE".*

```sql
WITH Hierarchy AS (
    SELECT EmpId, Name, ManagerId, 0 AS Level, CAST(Name AS VARCHAR(200)) AS Path
    FROM Employees WHERE ManagerId IS NULL                       -- anchor: the top boss
    UNION ALL
    SELECT e.EmpId, e.Name, e.ManagerId, h.Level + 1, CAST(h.Path + ' > ' + e.Name AS VARCHAR(200))
    FROM Employees e JOIN Hierarchy h ON e.ManagerId = h.EmpId   -- recursive member
)
SELECT Level, Path FROM Hierarchy ORDER BY Path;
-- 0 John | 1 John > Alice | 2 John > Alice > Bob | 1 John > Carol | 1 John > Mark | 2 John > Mark > Dave | 2 John > Mark > Eve
```
```sql
-- Chain of managers ABOVE one employee (Dave)
WITH Chain AS (
    SELECT EmpId, Name, ManagerId FROM Employees WHERE Name = 'Dave'
    UNION ALL
    SELECT m.EmpId, m.Name, m.ManagerId FROM Employees m JOIN Chain c ON m.EmpId = c.ManagerId
)
SELECT Name FROM Chain;                             -- Dave, Mark, John
```

---

## 13. Join row counts (asked as puzzles)

**Difficulty:** Medium · **Asked:** 3 times in the question bank

*"Table A has 1,1,1,1,NULL,NULL and Table B has 1,1,9,10,NULL,NULL — how many rows for each join?"*

```sql
DECLARE @A TABLE (Id INT); DECLARE @B TABLE (Id INT);
INSERT INTO @A VALUES (1),(1),(1),(1),(NULL),(NULL);
INSERT INTO @B VALUES (1),(1),(9),(10),(NULL),(NULL);
SELECT
  (SELECT COUNT(*) FROM @A a JOIN @B b ON a.Id = b.Id)            AS InnerJoin,   -- 8  (4 ones x 2 ones; NULL never equals NULL)
  (SELECT COUNT(*) FROM @A a LEFT JOIN @B b ON a.Id = b.Id)       AS LeftJoin,    -- 10 (8 + 2 unmatched NULLs from A)
  (SELECT COUNT(*) FROM @A a RIGHT JOIN @B b ON a.Id = b.Id)      AS RightJoin,   -- 12 (8 + 9, 10, NULL, NULL from B)
  (SELECT COUNT(*) FROM @A a FULL JOIN @B b ON a.Id = b.Id)       AS FullJoin,    -- 14 (8 + 2 + 4)
  (SELECT COUNT(*) FROM @A a CROSS JOIN @B b)                     AS CrossJoin;   -- 36 (6 x 6)
```
Rules: **CROSS JOIN** = rows(A) × rows(B) (10 × 5 = 50). **INNER** = matching pairs (duplicates multiply). **LEFT** = inner rows + unmatched
left rows (so ≥ rows(A) when keys are unique in B; can exceed rows(A) when B has duplicates). **NULL = NULL is not true** in joins.

```sql
-- A: 1..8, B: 2,3,5,7 (another company's variant)
DECLARE @A TABLE (Id INT); DECLARE @B TABLE (Id INT);
INSERT INTO @A VALUES (1),(2),(3),(4),(5),(6),(7),(8);
INSERT INTO @B VALUES (2),(3),(5),(7);
SELECT a.Id FROM @A a WHERE a.Id NOT IN (SELECT Id FROM @B);    -- 1,4,6,8  (rows in A not in B)
SELECT a.Id FROM @A a JOIN @B b ON a.Id = b.Id;                 -- 2,3,5,7
```
**`NOT IN` trap:** if the subquery returns a **NULL**, `NOT IN` returns **no rows** (comparison with NULL is unknown). Prefer `NOT EXISTS`.

---

## 14. Writing a query without JOIN

**Difficulty:** Easy · **Asked:** 1 time in the question bank

```sql
-- Employees in the IT department without the JOIN keyword
SELECT Name FROM Employees WHERE DeptId IN (SELECT DeptId FROM Departments WHERE DeptName = 'IT');
SELECT e.Name FROM Employees e WHERE EXISTS (SELECT 1 FROM Departments d WHERE d.DeptId = e.DeptId AND d.DeptName = 'IT');
SELECT e.Name, d.DeptName FROM Employees e, Departments d WHERE e.DeptId = d.DeptId AND d.DeptName = 'IT';   -- old comma syntax (implicit inner join)
```

---

## 15. CTE that filters (ratings between 3 and 4)

**Difficulty:** Medium · **Asked:** 1 time in the question bank

```sql
WITH Ratings AS (
    SELECT Name, CAST(Salary / 3000.0 AS DECIMAL(4,2)) AS Rating FROM Employees    -- derived rating for the demo
)
SELECT Name, Rating FROM Ratings WHERE Rating > 3 AND Rating < 4;                  -- John 3.33
```

---

## 16. PIVOT

**Difficulty:** Hard · **Asked:** 1 time in the question bank

```sql
-- Headcount per department as columns
SELECT *
FROM (SELECT d.DeptName, e.EmpId FROM Employees e JOIN Departments d ON d.DeptId = e.DeptId) src
PIVOT (COUNT(EmpId) FOR DeptName IN ([IT], [HR], [Finance], [Legal])) p;          -- IT 4 | HR 2 | Finance 1 | Legal 0
```
Without PIVOT (more portable): `SUM(CASE WHEN DeptName = 'IT' THEN 1 ELSE 0 END) AS IT, ...`.

---

## 17. Insert multiple rows in one transaction with error handling

**Difficulty:** Medium · **Asked:** 1 time in the question bank

```sql
BEGIN TRY
    BEGIN TRANSACTION;
        INSERT INTO Departments (DeptId, DeptName) VALUES (10, 'Sales'), (11, 'Support');   -- multi-row insert
        INSERT INTO Departments (DeptId, DeptName) VALUES (10, 'Duplicate');               -- PK violation -> jumps to CATCH
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    SELECT ERROR_NUMBER() AS ErrNo, ERROR_MESSAGE() AS ErrMsg;   -- 2627 Violation of PRIMARY KEY constraint ...
END CATCH;
SELECT COUNT(*) AS SalesRows FROM Departments WHERE DeptId IN (10, 11);   -- 0: everything rolled back
```

---

## 18. Table-valued parameter (pass a whole table to a stored procedure)

**Difficulty:** Hard · **Asked:** 2 times in the question bank

```sql
CREATE TYPE dbo.IdList AS TABLE (Id INT PRIMARY KEY);
```
```sql
CREATE PROCEDURE dbo.GetEmployeesByIds @Ids dbo.IdList READONLY     -- TVPs must be READONLY
AS
BEGIN
    SET NOCOUNT ON;
    SELECT e.EmpId, e.Name FROM Employees e JOIN @Ids i ON i.Id = e.EmpId ORDER BY e.EmpId;
END
```
```sql
DECLARE @ids dbo.IdList;
INSERT INTO @ids VALUES (1), (3), (5);
EXEC dbo.GetEmployeesByIds @Ids = @ids;              -- John, Alice, Carol
```
From C#: a `DataTable` parameter with `SqlDbType.Structured` and `TypeName = "dbo.IdList"`.

---

## 19. CHECK constraint — validate gender before insert

**Difficulty:** Easy · **Asked:** 1 time in the question bank

```sql
ALTER TABLE Employees ADD Gender CHAR(1) NULL CONSTRAINT CK_Employees_Gender CHECK (Gender IN ('M','F','O'));
```
```sql
BEGIN TRY
    UPDATE Employees SET Gender = 'X' WHERE EmpId = 1;
END TRY
BEGIN CATCH
    SELECT ERROR_MESSAGE() AS Msg;                   -- The UPDATE statement conflicted with the CHECK constraint "CK_Employees_Gender"...
END CATCH;
```

---

## 20. Students ↔ points (join + order by)

**Difficulty:** Easy · **Asked:** 1 time in the question bank

*Asked as: "student(ID, Name, Address) and Point(ID, StudentID, Point) — need name, address and points in descending order".*

```sql
DECLARE @Student TABLE (Id INT, Name VARCHAR(20), Address VARCHAR(20));
DECLARE @Point   TABLE (Id INT, StudentId INT, Point INT);
INSERT INTO @Student VALUES (1,'Asha','Pune'),(2,'Ravi','Delhi');
INSERT INTO @Point VALUES (1,1,40),(2,2,75),(3,1,90);
SELECT s.Name, s.Address, p.Point
FROM @Student s JOIN @Point p ON p.StudentId = s.Id
ORDER BY p.Point DESC;                               -- Asha 90 | Ravi 75 | Asha 40
```

---

## 21. Student / Department / Subject report with all possible combinations

**Difficulty:** Medium · **Asked:** 2 times in the question bank

*Asked as: tables Std(Id, Name), Dep(Id, Name), Sub(Id, Name) — "fix the tables and give a report of all possible records".*
Without relationships the only "all possible records" is a **CROSS JOIN** (every combination). The right fix is to add the relationships:
`Students.DeptId → Departments`, and a junction `StudentSubjects(StudentId, SubjectId)` (many-to-many), then join:

```sql
DECLARE @Std TABLE (Id INT, Name VARCHAR(20), DeptId INT);
DECLARE @Dep TABLE (Id INT, Name VARCHAR(20));
DECLARE @Sub TABLE (Id INT, Name VARCHAR(20));
DECLARE @StdSub TABLE (StudentId INT, SubjectId INT);
INSERT INTO @Dep VALUES (1,'Science'),(2,'Arts');
INSERT INTO @Std VALUES (1,'Asha',1),(2,'Ravi',2);
INSERT INTO @Sub VALUES (1,'Physics'),(2,'History'),(3,'Maths');
INSERT INTO @StdSub VALUES (1,1),(1,3),(2,2);
SELECT s.Name AS Student, d.Name AS Department, sb.Name AS Subject
FROM @Std s
JOIN @Dep d ON d.Id = s.DeptId
LEFT JOIN @StdSub ss ON ss.StudentId = s.Id
LEFT JOIN @Sub sb ON sb.Id = ss.SubjectId
ORDER BY s.Name, sb.Name;                            -- Asha Science Maths | Asha Science Physics | Ravi Arts History
```
