use sistema_cursos;

insert into Registro_Progresso
(nome_tabela, id_registro, tipo, valor, data_registro)

with recursive datas as (

    select
        0 as numero_dia,
        date_sub(current_date, interval 119 day) as dia

    union all

    select
        numero_dia + 1,
        date_add(dia, interval 1 day)

    from datas

    where numero_dia < 119
),

cursos_usuario as (

    select
        cu.id_usuario,
        cu.id_curso_usuario,
        c.carga_horaria,

        row_number() over (
            partition by cu.id_usuario
            order by cu.id_curso_usuario
        ) as ordem_curso

    from Curso_Usuario cu

    join Curso c
        on c.id_curso = cu.id_curso

    join Usuario u
        on u.id_usuario = cu.id_usuario

    where u.papel_acesso = 'COLABORADOR'
),

horas_por_dia as (

    select
        d.numero_dia,
        d.dia,
        cu.id_usuario,

        sum(
            case

                -- primeiros 60 dias:
                -- considera somente os 2 primeiros cursos
                when d.numero_dia < 60
                     and cu.ordem_curso <= 2
                then cu.carga_horaria

                -- depois de 60 dias:
                -- considera todos os cursos atuais
                when d.numero_dia >= 60
                then cu.carga_horaria

                else 0

            end
        ) as horas_total

    from datas d

    cross join cursos_usuario cu

    group by
        d.numero_dia,
        d.dia,
        cu.id_usuario
)

select
    'Usuario',
    id_usuario,
    'HORAS_TOTAL',
    horas_total,
    timestamp(dia, '10:05:00')

from horas_por_dia

order by
    id_usuario,
    dia;