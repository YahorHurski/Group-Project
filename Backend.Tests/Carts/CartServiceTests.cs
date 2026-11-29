using Backend.Model;
using Backend.Services.Carts;
using Backend.Services.Common;
using Backend.Tests.Catalog;
using Microsoft.EntityFrameworkCore;

namespace Backend.Tests.Carts;

/// <summary><see cref="CartService"/> against a real PostgreSQL database (skipped when none is reachable).</summary>
public class CartServiceTests(PostgresCatalogFixture fixture) : IClassFixture<PostgresCatalogFixture>
{
    [SkippableFact]
    public async Task Cart_AddUpdateRemove_CalculatesTotalsAndRespectsStock()
    {
        Skip.IfNot(fixture.Available, fixture.SkipReason);
        await using var db = fixture.CreateContext();
        var user = new User { Email = $"{Guid.NewGuid():N}@test.local", PasswordHash = "x" };
        db.Users.Add(user);
        await db.SaveChangesAsync();
        var mouse = await db.Products.SingleAsync(p => p.Name == "Mouse"); // 25.00, stock 40
        var book = await db.Products.SingleAsync(p => p.Name == "C# in Depth"); // 45.50, stock 3
        var soldOut = await db.Products.SingleAsync(p => p.Name == "Old Atlas"); // stock 0
        var carts = new CartService(db);

        await carts.AddItemAsync(user.Id, mouse.Id, 1);
        await carts.AddItemAsync(user.Id, mouse.Id, 1);
        var added = await carts.AddItemAsync(user.Id, book.Id, 3);

        Assert.Equal(5, added.Value!.TotalQuantity);
        Assert.Equal(186.50m, added.Value.TotalPrice);
        Assert.Equal(ResultStatus.Conflict, (await carts.AddItemAsync(user.Id, book.Id, 1)).Status);
        Assert.Equal(ResultStatus.Conflict, (await carts.AddItemAsync(user.Id, mouse.Id, int.MaxValue)).Status);
        Assert.Equal(ResultStatus.Conflict, (await carts.AddItemAsync(user.Id, soldOut.Id, 1)).Status);
        Assert.Equal(ResultStatus.Conflict, (await carts.UpdateItemAsync(user.Id, book.Id, 4)).Status);
        Assert.Equal(ResultStatus.NotFound, (await carts.AddItemAsync(user.Id, 999999, 1)).Status);

        var updated = await carts.UpdateItemAsync(user.Id, mouse.Id, 10);
        Assert.Equal(386.50m, updated.Value!.TotalPrice);

        // Another user must not see or touch this cart.
        Assert.Empty((await carts.GetAsync(user.Id + 1000)).Items);
        Assert.Equal(ResultStatus.NotFound, (await carts.RemoveItemAsync(user.Id + 1000, mouse.Id)).Status);

        var removed = await carts.RemoveItemAsync(user.Id, book.Id);
        Assert.Equal(250m, Assert.Single(removed.Value!.Items).LineTotal);
    }
}
